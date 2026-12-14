// Pagos de inscripción con validación MANUAL. Una captura de Yape/Plin y un
// número de operación NO prueban que el dinero llegó: el organizador debe
// revisar su app y aprobar o rechazar. No existe verificación automática.
import { prisma } from "../../services/prisma";
import { audit } from "../../services/audit";
import { deleteStoredFile, saveFile, validateUpload } from "../../services/storage";
import { AppError, invalidState, notFound } from "../../utils/errors";
import { assertUuid, parseInput } from "../../validators/parse";
import { paymentReviewSchema, paymentSubmissionSchema } from "@shared/validators";
import type { PaymentStatus, Prisma } from "../../generated/prisma/client";
import type { OrganizerContext } from "../organizers/organizer.service";
import { CAPACITY_TX_OPTIONS, lockEvent, sweepEvent } from "../participants/capacity";

export interface PaymentSubmission {
  methodType: unknown;
  operationNumber?: unknown;
  file: unknown;
}

export async function submitPayment(userId: string, participantId: string, input: PaymentSubmission) {
  assertUuid(participantId, "La inscripción");
  const fields = parseInput(paymentSubmissionSchema, {
    methodType: input.methodType,
    operationNumber: input.operationNumber || undefined,
  });
  const found = await prisma.eventParticipant.findFirst({
    where: { id: participantId, userId },
    select: { eventId: true, organizerId: true },
  });
  if (!found) throw notFound("La inscripción");

  const file = await validateUpload(input.file, "receipt");
  const storageKey = await saveFile(`receipts/${found.organizerId}`, file.buffer, file.ext);

  try {
    return await prisma.$transaction(async (tx) => {
      await lockEvent(tx, found.eventId);
      const now = new Date();
      const participant = await tx.eventParticipant.findUniqueOrThrow({
        where: { id: participantId },
        include: { event: { select: { priceCents: true, status: true } } },
      });
      if (participant.status !== "RESERVED") {
        throw invalidState(
          participant.status === "PENDING_VALIDATION"
            ? "Ya enviaste un comprobante; espera la revisión del organizador."
            : "Esta inscripción no tiene un pago pendiente.",
        );
      }
      if (!participant.expiresAt || participant.expiresAt <= now) {
        throw invalidState("Tu reserva venció y el cupo se liberó. Vuelve a inscribirte si aún hay cupos.");
      }
      if (!["PUBLISHED", "IN_PROGRESS"].includes(participant.event.status)) {
        throw invalidState("El evento ya no acepta pagos.");
      }
      const method = await tx.paymentMethod.findFirst({
        where: { organizerId: found.organizerId, type: fields.methodType, isActive: true },
        select: { id: true },
      });
      if (!method) {
        throw new AppError("VALIDATION_ERROR", "El organizador no tiene activo ese método de pago.", {
          methodType: "Método no disponible",
        });
      }
      const payment = await tx.participantPayment.create({
        data: {
          organizerId: found.organizerId,
          eventId: found.eventId,
          participantId,
          amountCents: participant.event.priceCents,
          methodType: fields.methodType,
          operationNumber: fields.operationNumber ?? null,
          status: "PENDING",
          submittedAt: now,
          receipts: {
            create: {
              organizerId: found.organizerId,
              uploadedById: userId,
              storageKey,
              mimeType: file.mime,
              sizeBytes: file.size,
              sha256: file.sha256,
            },
          },
        },
      });
      await tx.eventParticipant.update({
        where: { id: participantId },
        data: { status: "PENDING_VALIDATION", expiresAt: null },
      });
      await audit(tx, {
        organizerId: found.organizerId,
        actorId: userId,
        action: "payment.submitted",
        entityType: "ParticipantPayment",
        entityId: payment.id,
      });
      return payment;
    }, CAPACITY_TX_OPTIONS);
  } catch (error) {
    await deleteStoredFile(storageKey);
    throw error;
  }
}

export async function reviewPayment(ctx: OrganizerContext, paymentId: string, input: unknown) {
  assertUuid(paymentId, "El pago");
  const { decision, reason } = parseInput(paymentReviewSchema, input);
  const found = await prisma.participantPayment.findFirst({
    where: { id: paymentId, organizerId: ctx.organizerId },
    select: { eventId: true },
  });
  if (!found) throw notFound("El pago");

  return prisma.$transaction(async (tx) => {
    await lockEvent(tx, found.eventId);
    const now = new Date();
    const payment = await tx.participantPayment.findUniqueOrThrow({
      where: { id: paymentId },
      include: { participant: { include: { event: true } } },
    });
    const participant = payment.participant;
    const active = ["RESERVED", "PENDING_VALIDATION", "CONFIRMED"].includes(participant.status);
    let status: PaymentStatus;

    if (decision === "approve") {
      if (payment.status !== "PENDING") throw invalidState("Solo se pueden aprobar pagos pendientes.");
      if (participant.status !== "PENDING_VALIDATION") {
        throw invalidState("La inscripción ya no está activa. Rechaza el pago o márcalo como reembolsado.");
      }
      status = "APPROVED";
      await tx.eventParticipant.update({
        where: { id: participant.id },
        data: { status: "CONFIRMED", confirmedAt: now, expiresAt: null },
      });
    } else if (decision === "reject") {
      if (payment.status !== "PENDING") throw invalidState("Solo se pueden rechazar pagos pendientes.");
      status = "REJECTED";
      if (participant.status === "PENDING_VALIDATION") {
        // El jugador conserva su cupo un tiempo para enviar un comprobante correcto.
        await tx.eventParticipant.update({
          where: { id: participant.id },
          data: {
            status: "RESERVED",
            expiresAt: new Date(now.getTime() + participant.event.reservationMinutes * 60_000),
          },
        });
      }
    } else {
      if (!["APPROVED", "PENDING"].includes(payment.status)) {
        throw invalidState("Solo se pueden reembolsar pagos aprobados o pendientes.");
      }
      status = "REFUNDED";
      if (active) {
        await tx.eventParticipant.update({ where: { id: participant.id }, data: { status: "CANCELED", canceledAt: now } });
        await tx.teamPlayer.deleteMany({ where: { participantId: participant.id } });
        await sweepEvent(tx, participant.event, now);
      }
    }

    const updated = await tx.participantPayment.update({
      where: { id: paymentId },
      data: {
        status,
        reviewedAt: now,
        reviewedById: ctx.userId,
        rejectionReason: decision === "reject" ? reason : decision === "refund" ? (reason ?? null) : null,
      },
    });
    await audit(tx, {
      organizerId: ctx.organizerId,
      actorId: ctx.userId,
      action: `payment.${decision}`,
      entityType: "ParticipantPayment",
      entityId: paymentId,
    });
    return updated;
  }, CAPACITY_TX_OPTIONS);
}

export async function listOrganizerPayments(
  ctx: OrganizerContext,
  filter: { status?: string; eventId?: string } = {},
) {
  const where: Prisma.ParticipantPaymentWhereInput = { organizerId: ctx.organizerId };
  if (filter.status && ["PENDING", "APPROVED", "REJECTED", "REFUNDED"].includes(filter.status)) {
    where.status = filter.status as PaymentStatus;
  }
  if (filter.eventId) where.eventId = assertUuid(filter.eventId, "El evento");
  return prisma.participantPayment.findMany({
    where,
    orderBy: [{ status: "asc" }, { submittedAt: "desc" }],
    take: 300,
    include: {
      event: { select: { id: true, name: true, slug: true } },
      participant: {
        select: {
          id: true,
          status: true,
          user: { select: { fullName: true, email: true, profile: { select: { phone: true } } } },
        },
      },
      receipts: { select: { id: true, mimeType: true, purgedAt: true } },
      reviewedBy: { select: { fullName: true } },
    },
  });
}

export type OrganizerPayment = Awaited<ReturnType<typeof listOrganizerPayments>>[number];

/**
 * Autoriza la descarga de un comprobante privado: solo el jugador que lo subió
 * o un miembro del organizador dueño del pago.
 */
export async function getReceiptForViewer(userId: string, receiptId: string) {
  assertUuid(receiptId, "El comprobante");
  const receipt = await prisma.paymentReceipt.findUnique({ where: { id: receiptId } });
  if (!receipt) throw notFound("El comprobante");
  if (receipt.uploadedById !== userId) {
    const member = await prisma.organizerMember.findFirst({
      where: { organizerId: receipt.organizerId, userId },
      select: { id: true },
    });
    if (!member) throw notFound("El comprobante");
  }
  if (receipt.purgedAt) throw notFound("El comprobante (eliminado por la política de retención)");
  return receipt;
}
