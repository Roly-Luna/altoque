// Consultas PÚBLICAS. Devuelven DTOs construidos explícitamente con solo la
// información autorizada: sin correos, teléfonos, comprobantes ni nombres
// completos de participantes.
import { prisma } from "../../services/prisma";
import { notFound } from "../../utils/errors";
import { limaDateTime, toLimaParts } from "@shared/format";
import { publicEventFiltersSchema } from "@shared/validators";
import type { Prisma } from "../../generated/prisma/client";
import { computeStandings, computeTopScorers, publicName } from "../matches/standings";
import { occupyingWhere } from "../participants/capacity";

const PUBLIC_STATUSES = ["PUBLISHED", "IN_PROGRESS", "FINISHED", "CANCELED"] as const;
const DAY_MS = 24 * 60 * 60 * 1000;

function dateRange(when: string | undefined, now: Date): Prisma.EventWhereInput {
  if (!when || when === "all") return {};
  const today = limaDateTime(toLimaParts(now).date, "00:00");
  if (when === "today") return { startsAt: { gte: today, lt: new Date(today.getTime() + DAY_MS) } };
  if (when === "week") return { startsAt: { gte: today, lt: new Date(today.getTime() + 7 * DAY_MS) } };
  // Fin de semana: próximo sábado 00:00 a lunes 00:00 (hora de Lima).
  const weekday = new Date(today.getTime() + 5 * 60 * 60 * 1000).getUTCDay(); // 0 = domingo
  const daysToSaturday = weekday === 0 ? -1 : 6 - weekday;
  const saturday = new Date(today.getTime() + daysToSaturday * DAY_MS);
  return { startsAt: { gte: saturday, lt: new Date(saturday.getTime() + 2 * DAY_MS) } };
}

export async function listPublicEvents(rawFilters: unknown = {}, take = 30) {
  const parsed = publicEventFiltersSchema.safeParse(rawFilters);
  const filters = parsed.success ? parsed.data : {};
  const now = new Date();
  const events = await prisma.event.findMany({
    where: {
      status: { in: ["PUBLISHED", "IN_PROGRESS"] },
      endsAt: { gte: now },
      ...dateRange(filters.when, now),
      ...(filters.district ? { district: filters.district } : {}),
      ...(filters.maxPrice !== undefined ? { priceCents: { lte: filters.maxPrice * 100 } } : {}),
      ...(filters.q
        ? {
            OR: [
              { name: { contains: filters.q, mode: "insensitive" as const } },
              { venue: { contains: filters.q, mode: "insensitive" as const } },
              { district: { contains: filters.q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    orderBy: { startsAt: "asc" },
    take,
    select: {
      id: true,
      slug: true,
      name: true,
      modality: true,
      format: true,
      startsAt: true,
      endsAt: true,
      venue: true,
      district: true,
      priceCents: true,
      maxParticipants: true,
      status: true,
      imageKey: true,
      organizer: { select: { name: true } },
    },
  });
  const counts = await Promise.all(events.map((e) => prisma.eventParticipant.count({ where: occupyingWhere(e.id, now) })));
  const offers = await prisma.waitlistEntry.groupBy({
    by: ["eventId"],
    where: { eventId: { in: events.map((e) => e.id) }, status: "OFFERED", offerExpiresAt: { gt: now } },
    _count: { _all: true },
  });
  const offersBy = new Map(offers.map((o) => [o.eventId, o._count._all]));
  return events.map(({ id, imageKey, ...e }, i) => ({
    ...e,
    id,
    hasImage: !!imageKey,
    organizerName: e.organizer.name,
    available: Math.max(e.maxParticipants - counts[i]! - (offersBy.get(id) ?? 0), 0),
  }));
}

export type PublicEventListItem = Awaited<ReturnType<typeof listPublicEvents>>[number];

export async function getPublicEvent(slug: string, viewerId?: string | null) {
  if (!/^[a-z0-9-]{3,160}$/.test(slug)) throw notFound("El evento");
  const now = new Date();
  const event = await prisma.event.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      imageKey: true,
      sport: true,
      modality: true,
      format: true,
      startsAt: true,
      endsAt: true,
      venue: true,
      address: true,
      district: true,
      priceCents: true,
      maxParticipants: true,
      teamCount: true,
      teamCapacity: true,
      reservationMinutes: true,
      status: true,
      organizerId: true,
      organizer: { select: { name: true } },
      teams: {
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          color: true,
          capacity: true,
          players: {
            orderBy: { createdAt: "asc" },
            select: { participant: { select: { user: { select: { fullName: true } } } } },
          },
        },
      },
      matches: {
        where: { status: { not: "CANCELED" } },
        orderBy: [{ round: "asc" }, { scheduledAt: "asc" }],
        select: {
          id: true,
          round: true,
          field: true,
          scheduledAt: true,
          status: true,
          homeScore: true,
          awayScore: true,
          homeTeamId: true,
          awayTeamId: true,
          homeTeam: { select: { name: true, color: true } },
          awayTeam: { select: { name: true, color: true } },
          goals: {
            orderBy: [{ minute: "asc" }, { createdAt: "asc" }],
            select: {
              minute: true,
              isOwnGoal: true,
              teamId: true,
              scorerParticipantId: true,
              scorer: { select: { user: { select: { fullName: true } } } },
              team: { select: { name: true } },
            },
          },
        },
      },
    },
  });
  if (!event || !(PUBLIC_STATUSES as readonly string[]).includes(event.status)) throw notFound("El evento");

  const [occupied, offers] = await Promise.all([
    prisma.eventParticipant.count({ where: occupyingWhere(event.id, now) }),
    prisma.waitlistEntry.count({ where: { eventId: event.id, status: "OFFERED", offerExpiresAt: { gt: now } } }),
  ]);
  const waitingCount = await prisma.waitlistEntry.count({ where: { eventId: event.id, status: "WAITING" } });

  let viewer: {
    registration: { id: string; status: string; expiresAt: Date | null } | null;
    waitlist: { status: string; position: number | null; offerExpiresAt: Date | null } | null;
  } | null = null;
  if (viewerId) {
    const [registration, waitlist] = await Promise.all([
      prisma.eventParticipant.findUnique({
        where: { eventId_userId: { eventId: event.id, userId: viewerId } },
        select: { id: true, status: true, expiresAt: true },
      }),
      prisma.waitlistEntry.findUnique({
        where: { eventId_userId: { eventId: event.id, userId: viewerId } },
        select: { status: true, createdAt: true, offerExpiresAt: true },
      }),
    ]);
    let position: number | null = null;
    if (waitlist?.status === "WAITING") {
      position =
        (await prisma.waitlistEntry.count({
          where: { eventId: event.id, status: "WAITING", createdAt: { lt: waitlist.createdAt } },
        })) + 1;
    }
    const regActive =
      registration &&
      (registration.status !== "RESERVED" || (registration.expiresAt && registration.expiresAt > now));
    viewer = {
      registration: registration && regActive ? registration : registration ? { ...registration, status: "EXPIRED" } : null,
      waitlist:
        waitlist && ["WAITING", "OFFERED"].includes(waitlist.status)
          ? {
              status:
                waitlist.status === "OFFERED" && waitlist.offerExpiresAt && waitlist.offerExpiresAt <= now
                  ? "EXPIRED"
                  : waitlist.status,
              position,
              offerExpiresAt: waitlist.offerExpiresAt,
            }
          : null,
    };
  }

  const teams = event.teams.map((t) => ({
    id: t.id,
    name: t.name,
    color: t.color,
    capacity: t.capacity,
    players: t.players.map((p) => publicName(p.participant.user.fullName)),
  }));
  const matches = event.matches.map((m) => ({
    id: m.id,
    round: m.round,
    field: m.field,
    scheduledAt: m.scheduledAt,
    status: m.status,
    homeScore: m.homeScore,
    awayScore: m.awayScore,
    homeTeam: m.homeTeam,
    awayTeam: m.awayTeam,
    goals: m.goals.map((g) => ({
      minute: g.minute,
      isOwnGoal: g.isOwnGoal,
      side: g.teamId === m.homeTeamId ? ("home" as const) : ("away" as const),
      scorer: g.scorer ? publicName(g.scorer.user.fullName) : null,
    })),
  }));
  const allGoals = event.matches.flatMap((m) =>
    m.goals.map((g) => ({
      scorerParticipantId: g.scorerParticipantId,
      isOwnGoal: g.isOwnGoal,
      scorerName: g.scorer ? publicName(g.scorer.user.fullName) : null,
      teamName: g.team.name,
    })),
  );

  const registrationOpen = event.status === "PUBLISHED" && event.startsAt > now;
  return {
    id: event.id,
    slug: event.slug,
    name: event.name,
    description: event.description,
    hasImage: !!event.imageKey,
    sport: event.sport,
    modality: event.modality,
    format: event.format,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    venue: event.venue,
    address: event.address,
    district: event.district,
    priceCents: event.priceCents,
    maxParticipants: event.maxParticipants,
    reservationMinutes: event.reservationMinutes,
    status: event.status,
    organizerName: event.organizer.name,
    occupied,
    available: Math.max(event.maxParticipants - occupied - offers, 0),
    waitingCount,
    registrationOpen,
    teams,
    matches,
    standings:
      event.format === "TOURNAMENT" && teams.length >= 2
        ? computeStandings(
            teams,
            event.matches.map((m) => ({
              homeTeamId: m.homeTeamId,
              awayTeamId: m.awayTeamId,
              homeScore: m.homeScore,
              awayScore: m.awayScore,
              status: m.status,
            })),
          )
        : null,
    topScorers: computeTopScorers(allGoals, 5),
    viewer,
  };
}

export type PublicEvent = Awaited<ReturnType<typeof getPublicEvent>>;

/** Vista pública de partidos: próximos y resultados recientes de eventos públicos. */
export async function listPublicMatches() {
  const now = new Date();
  const select = {
    id: true,
    scheduledAt: true,
    status: true,
    homeScore: true,
    awayScore: true,
    round: true,
    homeTeam: { select: { name: true, color: true } },
    awayTeam: { select: { name: true, color: true } },
    event: { select: { slug: true, name: true, venue: true } },
  } as const;
  const visible = { event: { status: { in: ["PUBLISHED", "IN_PROGRESS", "FINISHED"] as ("PUBLISHED" | "IN_PROGRESS" | "FINISHED")[] } } };
  const [live, upcoming, results] = await Promise.all([
    prisma.match.findMany({ where: { ...visible, status: "IN_PROGRESS" }, orderBy: { scheduledAt: "asc" }, take: 20, select }),
    prisma.match.findMany({
      where: { ...visible, status: "SCHEDULED", scheduledAt: { gte: new Date(now.getTime() - 3 * 60 * 60 * 1000) } },
      orderBy: { scheduledAt: "asc" },
      take: 20,
      select,
    }),
    prisma.match.findMany({ where: { ...visible, status: "FINISHED" }, orderBy: { scheduledAt: "desc" }, take: 30, select }),
  ]);
  return { live, upcoming, results };
}
