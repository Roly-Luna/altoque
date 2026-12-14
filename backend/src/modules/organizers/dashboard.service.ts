// Métricas del dashboard del organizador. Todas se calculan en PostgreSQL a
// partir de los registros reales del tenant; no hay valores inventados.
import { prisma } from "../../services/prisma";
import { limaDateTime, limaMonthKey, toLimaParts } from "@shared/format";
import type { OrganizerContext } from "./organizer.service";

export async function getDashboardSummary(ctx: OrganizerContext) {
  const now = new Date();
  const org = { organizerId: ctx.organizerId };
  const limaToday = toLimaParts(now).date;
  const monthStart = limaDateTime(`${limaToday.slice(0, 7)}-01`, "00:00");
  const sixMonthsAgo = new Date(monthStart);
  sixMonthsAgo.setUTCMonth(sixMonthsAgo.getUTCMonth() - 5);

  const [
    activeEvents,
    participantsActive,
    participantsTotal,
    pendingPayments,
    revenueTotal,
    revenueMonth,
    upcomingMatches,
    recentEvents,
    approvedForChart,
    registrationsForChart,
    hasPaymentMethods,
  ] = await Promise.all([
    prisma.event.count({ where: { ...org, status: { in: ["PUBLISHED", "IN_PROGRESS"] } } }),
    prisma.eventParticipant.count({
      where: {
        ...org,
        event: { status: { in: ["PUBLISHED", "IN_PROGRESS"] } },
        OR: [{ status: { in: ["PENDING_VALIDATION", "CONFIRMED"] } }, { status: "RESERVED", expiresAt: { gt: now } }],
      },
    }),
    prisma.eventParticipant.count({ where: { ...org, status: { in: ["PENDING_VALIDATION", "CONFIRMED"] } } }),
    prisma.participantPayment.count({ where: { ...org, status: "PENDING" } }),
    prisma.participantPayment.aggregate({ where: { ...org, status: "APPROVED" }, _sum: { amountCents: true } }),
    prisma.participantPayment.aggregate({
      where: { ...org, status: "APPROVED", reviewedAt: { gte: monthStart } },
      _sum: { amountCents: true },
    }),
    prisma.match.findMany({
      where: { ...org, status: { in: ["SCHEDULED", "IN_PROGRESS"] }, scheduledAt: { gte: new Date(now.getTime() - 2 * 60 * 60 * 1000) } },
      orderBy: { scheduledAt: "asc" },
      take: 5,
      select: {
        id: true,
        scheduledAt: true,
        status: true,
        homeScore: true,
        awayScore: true,
        homeTeam: { select: { name: true, color: true } },
        awayTeam: { select: { name: true, color: true } },
        event: { select: { id: true, name: true } },
      },
    }),
    prisma.event.findMany({
      where: org,
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, status: true, startsAt: true, venue: true, maxParticipants: true },
    }),
    prisma.participantPayment.findMany({
      where: { ...org, status: "APPROVED", reviewedAt: { gte: sixMonthsAgo } },
      select: { amountCents: true, reviewedAt: true },
    }),
    prisma.eventParticipant.findMany({
      where: { ...org, reservedAt: { gte: sixMonthsAgo } },
      select: { reservedAt: true },
    }),
    prisma.paymentMethod.count({ where: { ...org, isActive: true } }),
  ]);

  // Serie mensual (últimos 6 meses, hora de Lima).
  const months: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(monthStart);
    d.setUTCMonth(d.getUTCMonth() - i);
    months.push(limaMonthKey(new Date(d.getTime() + 12 * 60 * 60 * 1000)));
  }
  const revenueBy = new Map<string, number>();
  for (const p of approvedForChart) {
    const key = limaMonthKey(p.reviewedAt!);
    revenueBy.set(key, (revenueBy.get(key) ?? 0) + p.amountCents);
  }
  const regsBy = new Map<string, number>();
  for (const r of registrationsForChart) {
    const key = limaMonthKey(r.reservedAt);
    regsBy.set(key, (regsBy.get(key) ?? 0) + 1);
  }
  const monthly = months.map((month) => ({
    month,
    revenueCents: revenueBy.get(month) ?? 0,
    registrations: regsBy.get(month) ?? 0,
  }));

  const recentIds = recentEvents.map((e) => e.id);
  const recentOccupied = await prisma.eventParticipant.groupBy({
    by: ["eventId"],
    where: {
      eventId: { in: recentIds },
      OR: [{ status: { in: ["PENDING_VALIDATION", "CONFIRMED"] } }, { status: "RESERVED", expiresAt: { gt: now } }],
    },
    _count: { _all: true },
  });
  const occBy = new Map(recentOccupied.map((r) => [r.eventId, r._count._all]));

  return {
    activeEvents,
    participantsActive,
    participantsTotal,
    pendingPayments,
    revenueTotalCents: revenueTotal._sum.amountCents ?? 0,
    revenueMonthCents: revenueMonth._sum.amountCents ?? 0,
    upcomingMatches,
    recentEvents: recentEvents.map((e) => ({ ...e, occupied: occBy.get(e.id) ?? 0 })),
    monthly,
    hasChartData: monthly.some((m) => m.revenueCents > 0 || m.registrations > 0),
    hasPaymentMethods: hasPaymentMethods > 0,
  };
}
