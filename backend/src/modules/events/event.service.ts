// Gestión de eventos del organizador. Toda consulta filtra por organizerId
// obtenido de la sesión (OrganizerContext).
import { prisma } from "../../services/prisma";
import { audit } from "../../services/audit";
import { deleteStoredFile, saveFile, validateUpload } from "../../services/storage";
import { AppError, forbidden, invalidState, notFound } from "../../utils/errors";
import { uniqueSlug } from "../../utils/slug";
import { assertUuid, parseInput } from "../../validators/parse";
import { duplicateEventSchema, eventFormSchema, eventStatusActionSchema } from "@shared/validators";
import { limaDateTime, parseMoneyToCents } from "@shared/format";
import type { EventStatus } from "../../generated/prisma/client";
import type { OrganizerContext } from "../organizers/organizer.service";
import { CAPACITY_TX_OPTIONS, countOccupied, lockEvent, sweepEvent } from "../participants/capacity";

/** Convierte el formulario (fecha + horas de Lima) en columnas de la BD. */
function toEventData(input: unknown) {
  const v = parseInput(eventFormSchema, input);
  const startsAt = limaDateTime(v.date, v.startTime);
  let endsAt = limaDateTime(v.date, v.endTime);
  // Si la hora de fin es menor, el evento termina al día siguiente (ej. 22:00–00:00).
  if (endsAt <= startsAt) endsAt = new Date(endsAt.getTime() + 24 * 60 * 60 * 1000);
  return {
    name: v.name,
    description: v.description ?? "",
    sport: v.sport,
    modality: v.modality,
    format: v.format,
    startsAt,
    endsAt,
    venue: v.venue,
    address: v.address,
    district: v.district ?? null,
    priceCents: parseMoneyToCents(v.price),
    maxParticipants: v.maxParticipants,
    teamCount: v.teamCount,
    teamCapacity: v.teamCapacity,
    reservationMinutes: v.reservationMinutes,
  };
}

/** Obtiene un evento verificando que pertenezca al organizador de la sesión. */
export async function getOwnedEvent(ctx: OrganizerContext, eventId: string) {
  assertUuid(eventId, "El evento");
  const event = await prisma.event.findFirst({ where: { id: eventId, organizerId: ctx.organizerId } });
  if (!event) throw notFound("El evento");
  return event;
}

export async function listOrganizerEvents(ctx: OrganizerContext, filter: { status?: string; q?: string } = {}) {
  const now = new Date();
  const status = ["DRAFT", "PUBLISHED", "IN_PROGRESS", "FINISHED", "CANCELED"].includes(filter.status ?? "")
    ? (filter.status as EventStatus)
    : undefined;
  const events = await prisma.event.findMany({
    where: {
      organizerId: ctx.organizerId,
      ...(status ? { status } : {}),
      ...(filter.q ? { name: { contains: filter.q, mode: "insensitive" as const } } : {}),
    },
    orderBy: { startsAt: "desc" },
    select: {
      id: true,
      slug: true,
      name: true,
      status: true,
      startsAt: true,
      endsAt: true,
      venue: true,
      district: true,
      priceCents: true,
      maxParticipants: true,
    },
  });
  const ids = events.map((e) => e.id);
  const [occupied, pending] = await Promise.all([
    prisma.eventParticipant.groupBy({
      by: ["eventId"],
      where: {
        eventId: { in: ids },
        OR: [
          { status: { in: ["PENDING_VALIDATION", "CONFIRMED"] } },
          { status: "RESERVED", expiresAt: { gt: now } },
        ],
      },
      _count: { _all: true },
    }),
    prisma.participantPayment.groupBy({
      by: ["eventId"],
      where: { eventId: { in: ids }, status: "PENDING" },
      _count: { _all: true },
    }),
  ]);
  const occupiedBy = new Map(occupied.map((o) => [o.eventId, o._count._all]));
  const pendingBy = new Map(pending.map((p) => [p.eventId, p._count._all]));
  return events.map((e) => ({
    ...e,
    occupied: occupiedBy.get(e.id) ?? 0,
    pendingPayments: pendingBy.get(e.id) ?? 0,
  }));
}

export async function createEvent(ctx: OrganizerContext, input: unknown) {
  const data = toEventData(input);
  return prisma.$transaction(async (tx) => {
    const event = await tx.event.create({
      data: {
        ...data,
        slug: uniqueSlug(data.name),
        organizerId: ctx.organizerId,
        createdById: ctx.userId,
        status: "DRAFT",
      },
    });
    await audit(tx, {
      organizerId: ctx.organizerId,
      actorId: ctx.userId,
      action: "event.created",
      entityType: "Event",
      entityId: event.id,
    });
    return event;
  });
}

export async function updateEvent(ctx: OrganizerContext, eventId: string, input: unknown) {
  const current = await getOwnedEvent(ctx, eventId);
  if (["FINISHED", "CANCELED"].includes(current.status)) {
    throw invalidState("No se puede editar un evento finalizado o cancelado.");
  }
  const data = toEventData(input);
  return prisma.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    const occupied = await countOccupied(tx, eventId, new Date());
    if (data.maxParticipants < occupied.total) {
      throw new AppError("VALIDATION_ERROR", "Hay más inscritos que el nuevo máximo.", {
        maxParticipants: `Ya hay ${occupied.total} cupos ocupados`,
      });
    }
    const event = await tx.event.update({ where: { id: eventId }, data });
    // Si aumentó la capacidad, los cupos nuevos se ofrecen a la lista de espera.
    await sweepEvent(tx, event);
    await audit(tx, {
      organizerId: ctx.organizerId,
      actorId: ctx.userId,
      action: "event.updated",
      entityType: "Event",
      entityId: eventId,
    });
    return event;
  }, CAPACITY_TX_OPTIONS);
}

const TRANSITIONS: Record<string, { from: EventStatus[]; to: EventStatus }> = {
  publish: { from: ["DRAFT"], to: "PUBLISHED" },
  unpublish: { from: ["PUBLISHED"], to: "DRAFT" },
  start: { from: ["PUBLISHED"], to: "IN_PROGRESS" },
  finish: { from: ["PUBLISHED", "IN_PROGRESS"], to: "FINISHED" },
  cancel: { from: ["DRAFT", "PUBLISHED", "IN_PROGRESS"], to: "CANCELED" },
};

async function assertCanPublish(ctx: OrganizerContext) {
  const subscription = await prisma.subscription.findFirst({
    where: { organizerId: ctx.organizerId, status: { in: ["DEMO", "ACTIVE"] } },
    include: { plan: true },
    orderBy: { createdAt: "desc" },
  });
  if (!subscription) throw forbidden("Tu organización no tiene un plan activo.");
  const limit = subscription.plan.maxPublishedEvents;
  if (limit !== null) {
    const published = await prisma.event.count({
      where: { organizerId: ctx.organizerId, status: { in: ["PUBLISHED", "IN_PROGRESS"] } },
    });
    if (published >= limit) throw forbidden(`Tu plan permite ${limit} evento(s) publicado(s) a la vez.`);
  }
}

export async function changeEventStatus(ctx: OrganizerContext, eventId: string, input: unknown) {
  const { action } = parseInput(eventStatusActionSchema, input);
  const event = await getOwnedEvent(ctx, eventId);
  const transition = TRANSITIONS[action]!;
  if (!transition.from.includes(event.status)) {
    throw invalidState(`No se puede aplicar esta acción a un evento en estado ${event.status}.`);
  }
  if (action === "publish") await assertCanPublish(ctx);
  if (action === "unpublish") {
    const active = await prisma.eventParticipant.count({
      where: { eventId, status: { in: ["RESERVED", "PENDING_VALIDATION", "CONFIRMED"] } },
    });
    if (active > 0) throw invalidState("El evento ya tiene inscritos; no puede volver a borrador.");
  }
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    const updated = await tx.event.update({
      where: { id: eventId },
      data: {
        status: transition.to,
        ...(action === "publish" ? { publishedAt: now } : {}),
        ...(action === "finish" ? { finishedAt: now } : {}),
        ...(action === "cancel" ? { canceledAt: now } : {}),
      },
    });
    if (action === "cancel" || action === "finish") {
      // Las ofertas pendientes de lista de espera dejan de tener sentido.
      await tx.waitlistEntry.updateMany({
        where: { eventId, status: { in: ["WAITING", "OFFERED"] } },
        data: { status: "EXPIRED" },
      });
    }
    await audit(tx, {
      organizerId: ctx.organizerId,
      actorId: ctx.userId,
      action: `event.${action}`,
      entityType: "Event",
      entityId: eventId,
    });
    return updated;
  }, CAPACITY_TX_OPTIONS);
}

/** Duplica un evento (pichangas semanales): por defecto una semana después. */
export async function duplicateEvent(ctx: OrganizerContext, eventId: string, input: unknown) {
  const { shiftDays, copyTeams } = parseInput(duplicateEventSchema, input ?? {});
  const source = await getOwnedEvent(ctx, eventId);
  const shiftMs = shiftDays * 24 * 60 * 60 * 1000;
  const teams = copyTeams ? await prisma.team.findMany({ where: { eventId, organizerId: ctx.organizerId } }) : [];
  return prisma.$transaction(async (tx) => {
    const copy = await tx.event.create({
      data: {
        organizerId: ctx.organizerId,
        createdById: ctx.userId,
        slug: uniqueSlug(source.name),
        name: source.name,
        description: source.description,
        sport: source.sport,
        modality: source.modality,
        format: source.format,
        startsAt: new Date(source.startsAt.getTime() + shiftMs),
        endsAt: new Date(source.endsAt.getTime() + shiftMs),
        venue: source.venue,
        address: source.address,
        district: source.district,
        priceCents: source.priceCents,
        maxParticipants: source.maxParticipants,
        teamCount: source.teamCount,
        teamCapacity: source.teamCapacity,
        reservationMinutes: source.reservationMinutes,
        status: "DRAFT",
        duplicatedFromId: source.id,
      },
    });
    if (teams.length > 0) {
      await tx.team.createMany({
        data: teams.map((t) => ({
          organizerId: ctx.organizerId,
          eventId: copy.id,
          name: t.name,
          color: t.color,
          capacity: t.capacity,
        })),
      });
    }
    await audit(tx, {
      organizerId: ctx.organizerId,
      actorId: ctx.userId,
      action: "event.duplicated",
      entityType: "Event",
      entityId: copy.id,
      metadata: { sourceId: source.id, shiftDays },
    });
    return copy;
  });
}

export async function setEventImage(ctx: OrganizerContext, eventId: string, file: unknown) {
  const event = await getOwnedEvent(ctx, eventId);
  const validated = await validateUpload(file, "image");
  const key = await saveFile(`media/events/${ctx.organizerId}`, validated.buffer, validated.ext);
  await prisma.event.update({ where: { id: event.id }, data: { imageKey: key } });
  if (event.imageKey) await deleteStoredFile(event.imageKey);
  return key;
}

export async function removeEventImage(ctx: OrganizerContext, eventId: string) {
  const event = await getOwnedEvent(ctx, eventId);
  if (!event.imageKey) return;
  await prisma.event.update({ where: { id: event.id }, data: { imageKey: null } });
  await deleteStoredFile(event.imageKey);
}

/** Resumen de un evento para el panel (cupos, pagos, ingresos). */
export async function getEventOverview(ctx: OrganizerContext, eventId: string) {
  const event = await getOwnedEvent(ctx, eventId);
  const now = new Date();
  const [occupied, byStatus, payments, waitlist, teams, matches] = await Promise.all([
    prisma.eventParticipant.count({
      where: {
        eventId,
        OR: [
          { status: { in: ["PENDING_VALIDATION", "CONFIRMED"] } },
          { status: "RESERVED", expiresAt: { gt: now } },
        ],
      },
    }),
    prisma.eventParticipant.groupBy({ by: ["status"], where: { eventId }, _count: { _all: true } }),
    prisma.participantPayment.groupBy({
      by: ["status"],
      where: { eventId },
      _count: { _all: true },
      _sum: { amountCents: true },
    }),
    prisma.waitlistEntry.count({ where: { eventId, status: { in: ["WAITING", "OFFERED"] } } }),
    prisma.team.count({ where: { eventId } }),
    prisma.match.count({ where: { eventId } }),
  ]);
  return {
    event,
    occupied,
    available: Math.max(event.maxParticipants - occupied, 0),
    registrations: Object.fromEntries(byStatus.map((r) => [r.status, r._count._all])) as Record<string, number>,
    payments: Object.fromEntries(
      payments.map((p) => [p.status, { count: p._count._all, amountCents: p._sum.amountCents ?? 0 }]),
    ) as Record<string, { count: number; amountCents: number }>,
    waitlist,
    teams,
    matches,
  };
}
