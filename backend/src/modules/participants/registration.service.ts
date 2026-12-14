// Inscripciones de jugadores, cancelaciones, lista de espera y mantenimiento.
import { prisma } from "../../services/prisma";
import { audit } from "../../services/audit";
import { AppError, invalidState, notFound } from "../../utils/errors";
import { logger } from "../../utils/logger";
import { assertUuid } from "../../validators/parse";
import { CAPACITY_TX_OPTIONS, countOccupied, lockEvent, sweepEvent } from "./capacity";
import type { OrganizerContext } from "../organizers/organizer.service";

const REGISTRATION_CLOSED = "Las inscripciones para este evento están cerradas.";

async function findOpenEventBySlug(slug: string) {
  const event = await prisma.event.findUnique({ where: { slug }, select: { id: true, status: true } });
  if (!event || event.status === "DRAFT") throw notFound("El evento");
  return event;
}

/**
 * Inscribe al jugador. Transacción con bloqueo del evento: verifica cupos
 * (inscripciones activas + ofertas vigentes) antes de reservar.
 *  - Evento gratuito: queda CONFIRMED.
 *  - Evento con precio: queda RESERVED hasta `reservationMinutes`; si no
 *    adjunta comprobante a tiempo, la reserva vence y el cupo se libera.
 */
export async function registerForEvent(userId: string, slug: string) {
  const { id: eventId } = await findOpenEventBySlug(slug);
  return prisma.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    const now = new Date();
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    if (event.status !== "PUBLISHED" || event.startsAt <= now) throw invalidState(REGISTRATION_CLOSED);

    await sweepEvent(tx, event, now);

    const existing = await tx.eventParticipant.findUnique({ where: { eventId_userId: { eventId, userId } } });
    if (existing && ["RESERVED", "PENDING_VALIDATION", "CONFIRMED"].includes(existing.status)) {
      throw new AppError("ALREADY_REGISTERED", "Ya estás inscrito en este evento.");
    }

    const waitlist = await tx.waitlistEntry.findUnique({ where: { eventId_userId: { eventId, userId } } });
    const hasOffer = waitlist?.status === "OFFERED" && !!waitlist.offerExpiresAt && waitlist.offerExpiresAt > now;

    const occupied = await countOccupied(tx, eventId, now, hasOffer ? userId : undefined);
    if (occupied.total >= event.maxParticipants) {
      throw new AppError("EVENT_FULL", "El evento está lleno. Puedes unirte a la lista de espera.");
    }

    const isFree = event.priceCents === 0;
    const data = {
      status: isFree ? ("CONFIRMED" as const) : ("RESERVED" as const),
      reservedAt: now,
      expiresAt: isFree ? null : new Date(now.getTime() + event.reservationMinutes * 60_000),
      confirmedAt: isFree ? now : null,
      canceledAt: null,
    };
    const participant = existing
      ? await tx.eventParticipant.update({ where: { id: existing.id }, data })
      : await tx.eventParticipant.create({ data: { ...data, eventId, userId, organizerId: event.organizerId } });

    if (waitlist && ["WAITING", "OFFERED"].includes(waitlist.status)) {
      await tx.waitlistEntry.update({ where: { id: waitlist.id }, data: { status: "CLAIMED" } });
    }
    await audit(tx, {
      organizerId: event.organizerId,
      actorId: userId,
      action: "registration.created",
      entityType: "EventParticipant",
      entityId: participant.id,
      metadata: { eventId, status: participant.status },
    });
    return participant;
  }, CAPACITY_TX_OPTIONS);
}

/** Cancela una inscripción y ofrece el cupo liberado a la lista de espera. */
async function cancelParticipant(
  participantId: string,
  authorize: (p: { userId: string; organizerId: string }) => boolean,
  actorId: string,
  reason: "player" | "organizer",
) {
  assertUuid(participantId, "La inscripción");
  const found = await prisma.eventParticipant.findUnique({
    where: { id: participantId },
    select: { eventId: true, userId: true, organizerId: true },
  });
  if (!found || !authorize(found)) throw notFound("La inscripción");

  return prisma.$transaction(async (tx) => {
    await lockEvent(tx, found.eventId);
    const now = new Date();
    const participant = await tx.eventParticipant.findUniqueOrThrow({
      where: { id: participantId },
      include: { event: true },
    });
    if (!["RESERVED", "PENDING_VALIDATION", "CONFIRMED"].includes(participant.status)) {
      throw invalidState("La inscripción ya no está activa.");
    }
    if (["FINISHED", "CANCELED"].includes(participant.event.status)) {
      throw invalidState("El evento ya terminó o fue cancelado.");
    }
    if (reason === "player" && participant.event.startsAt <= now) {
      throw invalidState("El evento ya empezó; coordina directamente con el organizador.");
    }
    const updated = await tx.eventParticipant.update({
      where: { id: participantId },
      data: { status: "CANCELED", canceledAt: now },
    });
    await tx.teamPlayer.deleteMany({ where: { participantId } });
    const sweep = await sweepEvent(tx, participant.event, now);
    await audit(tx, {
      organizerId: participant.organizerId,
      actorId,
      action: reason === "player" ? "registration.canceled_by_player" : "registration.canceled_by_organizer",
      entityType: "EventParticipant",
      entityId: participantId,
      metadata: { eventId: participant.eventId, waitlistOffers: sweep.offered },
    });
    return updated;
  }, CAPACITY_TX_OPTIONS);
}

export function cancelRegistrationByPlayer(userId: string, participantId: string) {
  return cancelParticipant(participantId, (p) => p.userId === userId, userId, "player");
}

export function cancelRegistrationByOrganizer(ctx: OrganizerContext, participantId: string) {
  return cancelParticipant(participantId, (p) => p.organizerId === ctx.organizerId, ctx.userId, "organizer");
}

// ---------------------------------------------------------------------------
// Lista de espera
// ---------------------------------------------------------------------------

export async function joinWaitlist(userId: string, slug: string) {
  const { id: eventId } = await findOpenEventBySlug(slug);
  return prisma.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    const now = new Date();
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    if (event.status !== "PUBLISHED" || event.startsAt <= now) throw invalidState(REGISTRATION_CLOSED);
    await sweepEvent(tx, event, now);

    const participant = await tx.eventParticipant.findUnique({ where: { eventId_userId: { eventId, userId } } });
    if (participant && ["RESERVED", "PENDING_VALIDATION", "CONFIRMED"].includes(participant.status)) {
      throw new AppError("ALREADY_REGISTERED", "Ya estás inscrito en este evento.");
    }
    const occupied = await countOccupied(tx, eventId, now);
    if (occupied.total < event.maxParticipants) {
      throw invalidState("Todavía hay cupos disponibles: inscríbete directamente.");
    }
    const existing = await tx.waitlistEntry.findUnique({ where: { eventId_userId: { eventId, userId } } });
    if (existing && ["WAITING", "OFFERED"].includes(existing.status)) return existing;
    const entry = existing
      ? await tx.waitlistEntry.update({
          where: { id: existing.id },
          data: { status: "WAITING", createdAt: now, offeredAt: null, offerExpiresAt: null },
        })
      : await tx.waitlistEntry.create({ data: { eventId, userId, organizerId: event.organizerId } });
    await audit(tx, {
      organizerId: event.organizerId,
      actorId: userId,
      action: "waitlist.joined",
      entityType: "WaitlistEntry",
      entityId: entry.id,
    });
    return entry;
  }, CAPACITY_TX_OPTIONS);
}

export async function leaveWaitlist(userId: string, slug: string) {
  const { id: eventId } = await findOpenEventBySlug(slug);
  return prisma.$transaction(async (tx) => {
    await lockEvent(tx, eventId);
    const entry = await tx.waitlistEntry.findUnique({ where: { eventId_userId: { eventId, userId } } });
    if (!entry || !["WAITING", "OFFERED"].includes(entry.status)) throw notFound("Tu lugar en la lista de espera");
    await tx.waitlistEntry.update({ where: { id: entry.id }, data: { status: "CANCELED" } });
    // Si tenía una oferta, el cupo pasa al siguiente.
    const event = await tx.event.findUniqueOrThrow({ where: { id: eventId } });
    await sweepEvent(tx, event);
  }, CAPACITY_TX_OPTIONS);
}

// ---------------------------------------------------------------------------
// Mantenimiento periódico (reservas vencidas y ofertas)
// ---------------------------------------------------------------------------

export async function runCapacityMaintenance(now = new Date()) {
  const stale = await prisma.event.findMany({
    where: {
      OR: [
        { participants: { some: { status: "RESERVED", expiresAt: { lte: now } } } },
        { waitlist: { some: { status: "OFFERED", offerExpiresAt: { lte: now } } } },
      ],
    },
    select: { id: true },
    take: 200,
  });
  let expiredReservations = 0;
  let expiredOffers = 0;
  let offered = 0;
  for (const { id } of stale) {
    const result = await prisma.$transaction(async (tx) => {
      await lockEvent(tx, id);
      const event = await tx.event.findUniqueOrThrow({ where: { id } });
      return sweepEvent(tx, event, new Date());
    }, CAPACITY_TX_OPTIONS);
    expiredReservations += result.expiredReservations;
    expiredOffers += result.expiredOffers;
    offered += result.offered;
  }
  if (expiredReservations || expiredOffers || offered) {
    logger.info("maintenance.capacity", { expiredReservations, expiredOffers, offered });
  }
  return { events: stale.length, expiredReservations, expiredOffers, offered };
}

// ---------------------------------------------------------------------------
// Consultas del jugador
// ---------------------------------------------------------------------------

export async function listMyRegistrations(userId: string) {
  return prisma.eventParticipant.findMany({
    where: { userId },
    orderBy: { event: { startsAt: "desc" } },
    include: {
      event: {
        select: {
          id: true,
          slug: true,
          name: true,
          startsAt: true,
          endsAt: true,
          venue: true,
          district: true,
          priceCents: true,
          status: true,
          organizer: { select: { name: true } },
        },
      },
      payments: { orderBy: { submittedAt: "desc" }, take: 1, select: { status: true } },
    },
  });
}

export async function listMyWaitlist(userId: string) {
  return prisma.waitlistEntry.findMany({
    where: { userId, status: { in: ["WAITING", "OFFERED"] } },
    include: { event: { select: { slug: true, name: true, startsAt: true, status: true } } },
    orderBy: { createdAt: "asc" },
  });
}

/** Detalle de una inscripción para su dueño (incluye datos de pago del organizador). */
export async function getMyRegistration(userId: string, participantId: string) {
  assertUuid(participantId, "La inscripción");
  const participant = await prisma.eventParticipant.findFirst({
    where: { id: participantId, userId },
    include: {
      event: {
        select: {
          id: true,
          slug: true,
          name: true,
          startsAt: true,
          endsAt: true,
          venue: true,
          address: true,
          district: true,
          priceCents: true,
          status: true,
          reservationMinutes: true,
          organizer: {
            select: {
              name: true,
              paymentMethods: {
                where: { isActive: true },
                orderBy: { type: "asc" },
                select: { id: true, type: true, holderName: true, phoneNumber: true, qrImageKey: true },
              },
            },
          },
        },
      },
      payments: {
        orderBy: { submittedAt: "desc" },
        select: {
          id: true,
          status: true,
          amountCents: true,
          methodType: true,
          operationNumber: true,
          submittedAt: true,
          reviewedAt: true,
          rejectionReason: true,
          receipts: { select: { id: true, mimeType: true, purgedAt: true } },
        },
      },
      teamPlayer: { select: { team: { select: { name: true, color: true } } } },
    },
  });
  if (!participant) throw notFound("La inscripción");
  return participant;
}
