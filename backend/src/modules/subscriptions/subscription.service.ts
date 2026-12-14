// Monetización del SaaS (pagos del ORGANIZADOR a Al Toque), separada de los
// pagos de inscripción. En el MVP NO hay cobros reales: un pedido queda en
// estado PENDING y nunca se marca como pagado automáticamente.
import { prisma } from "../../services/prisma";
import { audit } from "../../services/audit";
import { invalidState } from "../../utils/errors";
import { parseInput } from "../../validators/parse";
import { platformOrderSchema } from "@shared/validators";
import { computeIgv } from "@shared/format";
import type { OrganizerContext } from "../organizers/organizer.service";

export function listPublicPlans() {
  return prisma.plan.findMany({ where: { isPublic: true }, orderBy: { priceCents: "asc" } });
}

export async function getBillingOverview(ctx: OrganizerContext) {
  const [subscription, plans, orders] = await Promise.all([
    prisma.subscription.findFirst({
      where: { organizerId: ctx.organizerId },
      orderBy: { createdAt: "desc" },
      include: { plan: true },
    }),
    listPublicPlans(),
    prisma.platformOrder.findMany({
      where: { organizerId: ctx.organizerId },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { plan: { select: { name: true } }, event: { select: { name: true } } },
    }),
  ]);
  return { subscription, plans, orders };
}

/** Registra la intención de compra. No procesa ningún cobro. */
export async function requestPlatformOrder(ctx: OrganizerContext, input: unknown) {
  const data = parseInput(platformOrderSchema, input);
  const plan = await prisma.plan.findUnique({ where: { code: data.planCode } });
  if (!plan) throw invalidState("El plan no está disponible.");
  const pending = await prisma.platformOrder.count({
    where: { organizerId: ctx.organizerId, planId: plan.id, status: "PENDING" },
  });
  if (pending > 0) throw invalidState("Ya tienes una solicitud pendiente para este plan.");
  if (data.eventId) {
    const event = await prisma.event.findFirst({ where: { id: data.eventId, organizerId: ctx.organizerId }, select: { id: true } });
    if (!event) throw invalidState("El evento no pertenece a tu organización.");
  }
  const totals = computeIgv(plan.priceCents, plan.igvRateBps);
  return prisma.$transaction(async (tx) => {
    const order = await tx.platformOrder.create({
      data: {
        organizerId: ctx.organizerId,
        planId: plan.id,
        eventId: data.eventId ?? null,
        subtotalCents: totals.subtotalCents,
        igvCents: totals.igvCents,
        totalCents: totals.totalCents,
        status: "PENDING",
        createdById: ctx.userId,
      },
    });
    await audit(tx, {
      organizerId: ctx.organizerId,
      actorId: ctx.userId,
      action: "platform_order.requested",
      entityType: "PlatformOrder",
      entityId: order.id,
      metadata: { plan: plan.code },
    });
    return order;
  });
}

export async function cancelPlatformOrder(ctx: OrganizerContext, orderId: string) {
  const order = await prisma.platformOrder.findFirst({ where: { id: orderId, organizerId: ctx.organizerId } });
  if (!order || order.status !== "PENDING") throw invalidState("Solo se pueden anular solicitudes pendientes.");
  return prisma.platformOrder.update({ where: { id: orderId }, data: { status: "CANCELED" } });
}
