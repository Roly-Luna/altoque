// Vista del organizador sobre los inscritos y la lista de espera de su evento.
import { prisma } from "../../services/prisma";
import type { OrganizerContext } from "../organizers/organizer.service";
import { getOwnedEvent } from "../events/event.service";

export async function listEventParticipants(ctx: OrganizerContext, eventId: string) {
  const event = await getOwnedEvent(ctx, eventId);
  const now = new Date();
  const [participants, waitlist] = await Promise.all([
    prisma.eventParticipant.findMany({
      where: { eventId: event.id, organizerId: ctx.organizerId },
      orderBy: [{ reservedAt: "asc" }],
      include: {
        user: { select: { fullName: true, email: true, profile: { select: { phone: true, position: true } } } },
        payments: {
          orderBy: { submittedAt: "desc" },
          take: 1,
          select: { id: true, status: true, amountCents: true },
        },
        teamPlayer: { select: { team: { select: { id: true, name: true, color: true } } } },
      },
    }),
    prisma.waitlistEntry.findMany({
      where: { eventId: event.id, organizerId: ctx.organizerId, status: { in: ["WAITING", "OFFERED"] } },
      orderBy: { createdAt: "asc" },
      include: { user: { select: { fullName: true, email: true } } },
    }),
  ]);
  return {
    event,
    participants: participants.map((p) => ({
      ...p,
      // Una reserva vencida que aún no barrió el mantenimiento se muestra como vencida.
      status: p.status === "RESERVED" && p.expiresAt && p.expiresAt <= now ? ("EXPIRED" as const) : p.status,
    })),
    waitlist,
  };
}

export type EventParticipantRow = Awaited<ReturnType<typeof listEventParticipants>>["participants"][number];
