// Métodos de cobro del organizador (Yape / Plin). El dinero de inscripción
// llega DIRECTAMENTE al organizador; Al Toque no lo recibe ni lo custodia.
import { prisma } from "../../services/prisma";
import { audit } from "../../services/audit";
import { deleteStoredFile, saveFile, validateUpload } from "../../services/storage";
import { invalidState, notFound } from "../../utils/errors";
import { assertUuid, parseInput } from "../../validators/parse";
import { paymentMethodSchema } from "@shared/validators";
import type { OrganizerContext } from "../organizers/organizer.service";

const MAX_METHODS = 6;

export function listPaymentMethods(ctx: OrganizerContext) {
  return prisma.paymentMethod.findMany({
    where: { organizerId: ctx.organizerId },
    orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
  });
}

async function getOwnedMethod(ctx: OrganizerContext, id: string) {
  assertUuid(id, "El método de pago");
  const method = await prisma.paymentMethod.findFirst({ where: { id, organizerId: ctx.organizerId } });
  if (!method) throw notFound("El método de pago");
  return method;
}

export async function createPaymentMethod(ctx: OrganizerContext, input: unknown) {
  const data = parseInput(paymentMethodSchema, input);
  const count = await prisma.paymentMethod.count({ where: { organizerId: ctx.organizerId } });
  if (count >= MAX_METHODS) throw invalidState(`Puedes registrar hasta ${MAX_METHODS} métodos de pago.`);
  return prisma.$transaction(async (tx) => {
    const method = await tx.paymentMethod.create({ data: { ...data, organizerId: ctx.organizerId } });
    await audit(tx, {
      organizerId: ctx.organizerId,
      actorId: ctx.userId,
      action: "payment_method.created",
      entityType: "PaymentMethod",
      entityId: method.id,
      metadata: { type: method.type },
    });
    return method;
  });
}

export async function updatePaymentMethod(ctx: OrganizerContext, id: string, input: unknown) {
  await getOwnedMethod(ctx, id);
  const data = parseInput(paymentMethodSchema, input);
  return prisma.paymentMethod.update({ where: { id }, data });
}

export async function deletePaymentMethod(ctx: OrganizerContext, id: string) {
  const method = await getOwnedMethod(ctx, id);
  await prisma.$transaction(async (tx) => {
    await tx.paymentMethod.delete({ where: { id } });
    await audit(tx, {
      organizerId: ctx.organizerId,
      actorId: ctx.userId,
      action: "payment_method.deleted",
      entityType: "PaymentMethod",
      entityId: id,
    });
  });
  if (method.qrImageKey) await deleteStoredFile(method.qrImageKey);
}

export async function setPaymentMethodQr(ctx: OrganizerContext, id: string, file: unknown) {
  const method = await getOwnedMethod(ctx, id);
  const validated = await validateUpload(file, "image");
  const key = await saveFile(`media/qr/${ctx.organizerId}`, validated.buffer, validated.ext);
  await prisma.paymentMethod.update({ where: { id }, data: { qrImageKey: key } });
  if (method.qrImageKey) await deleteStoredFile(method.qrImageKey);
}

/**
 * El QR del organizador solo lo ven sus miembros o jugadores con una
 * inscripción en alguno de sus eventos.
 */
export async function getQrForViewer(userId: string, methodId: string) {
  assertUuid(methodId, "El código QR");
  const method = await prisma.paymentMethod.findUnique({
    where: { id: methodId },
    select: { organizerId: true, qrImageKey: true, isActive: true },
  });
  if (!method?.qrImageKey) throw notFound("El código QR");
  const [member, participant] = await Promise.all([
    prisma.organizerMember.findFirst({ where: { organizerId: method.organizerId, userId }, select: { id: true } }),
    prisma.eventParticipant.findFirst({
      where: { organizerId: method.organizerId, userId, status: { in: ["RESERVED", "PENDING_VALIDATION", "CONFIRMED"] } },
      select: { id: true },
    }),
  ]);
  if (!member && !(participant && method.isActive)) throw notFound("El código QR");
  return method.qrImageKey;
}
