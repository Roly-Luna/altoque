// Control de cupos. Todas las operaciones que ocupan o liberan cupos se
// ejecutan dentro de una transacción que primero bloquea la fila del evento
// (SELECT ... FOR UPDATE). Así dos jugadores nunca obtienen el último cupo.
import type { Prisma } from "../../generated/prisma/client";
import type { Tx } from "../../services/prisma";

export const ACTIVE_REGISTRATION = ["RESERVED", "PENDING_VALIDATION", "CONFIRMED"] as const;

/** Opciones de transacción para operaciones que compiten por cupos. */
export const CAPACITY_TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

export async function lockEvent(tx: Tx, eventId: string) {
  await tx.$queryRaw`SELECT id FROM "events" WHERE id = ${eventId}::uuid FOR UPDATE`;
}

/** Filtro de inscripciones que ocupan cupo en este instante. */
export function occupyingWhere(eventId: string, now: Date): Prisma.EventParticipantWhereInput {
  return {
    eventId,
    OR: [
      { status: { in: ["PENDING_VALIDATION", "CONFIRMED"] } },
      { status: "RESERVED", expiresAt: { gt: now } },
    ],
  };
}

/** Cupos ocupados = inscripciones activas + ofertas vigentes de lista de espera. */
export async function countOccupied(tx: Tx, eventId: string, now: Date, excludeOfferForUserId?: string) {
  const [participants, offers] = await Promise.all([
    tx.eventParticipant.count({ where: occupyingWhere(eventId, now) }),
    tx.waitlistEntry.count({
      where: {
        eventId,
        status: "OFFERED",
        offerExpiresAt: { gt: now },
        ...(excludeOfferForUserId ? { userId: { not: excludeOfferForUserId } } : {}),
      },
    }),
  ]);
  return { participants, offers, total: participants + offers };
}

interface SweepableEvent {
  id: string;
  status: string;
  startsAt: Date;
  maxParticipants: number;
  reservationMinutes: number;
}

/**
 * Libera reservas vencidas, vence ofertas de lista de espera y ofrece los
 * cupos libres a los siguientes en la cola. Requiere el evento bloqueado.
 */
export async function sweepEvent(tx: Tx, event: SweepableEvent, now = new Date()) {
  const expired = await tx.eventParticipant.updateMany({
    where: { eventId: event.id, status: "RESERVED", expiresAt: { lte: now } },
    data: { status: "EXPIRED" },
  });
  if (expired.count > 0) {
    await tx.teamPlayer.deleteMany({ where: { participant: { eventId: event.id, status: "EXPIRED" } } });
  }
  const expiredOffers = await tx.waitlistEntry.updateMany({
    where: { eventId: event.id, status: "OFFERED", offerExpiresAt: { lte: now } },
    data: { status: "EXPIRED" },
  });
  const offered = await offerFreeSpots(tx, event, now);
  return { expiredReservations: expired.count, expiredOffers: expiredOffers.count, offered };
}

/** Ofrece cupos libres a la lista de espera en orden de llegada. */
export async function offerFreeSpots(tx: Tx, event: SweepableEvent, now = new Date()) {
  if (event.status !== "PUBLISHED" || event.startsAt <= now) return 0;
  const occupied = await countOccupied(tx, event.id, now);
  const free = event.maxParticipants - occupied.total;
  if (free <= 0) return 0;
  const next = await tx.waitlistEntry.findMany({
    where: { eventId: event.id, status: "WAITING" },
    orderBy: { createdAt: "asc" },
    take: free,
    select: { id: true },
  });
  if (next.length === 0) return 0;
  const offerExpiresAt = new Date(now.getTime() + event.reservationMinutes * 60_000);
  await tx.waitlistEntry.updateMany({
    where: { id: { in: next.map((n) => n.id) } },
    data: { status: "OFFERED", offeredAt: now, offerExpiresAt },
  });
  return next.length;
}
