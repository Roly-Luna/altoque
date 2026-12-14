// Partidos, goles y resultados. El marcador se deriva SIEMPRE de los goles
// registrados (se recalcula en la misma transacción).
import { prisma, type Tx } from "../../services/prisma";
import { audit } from "../../services/audit";
import { AppError, invalidState, notFound } from "../../utils/errors";
import { assertUuid, parseInput } from "../../validators/parse";
import { goalSchema, matchSchema, matchStatusActionSchema } from "@shared/validators";
import { limaDateTime } from "@shared/format";
import type { MatchStatus } from "../../generated/prisma/client";
import type { OrganizerContext } from "../organizers/organizer.service";
import { getOwnedEvent } from "../events/event.service";
import { computeStandings, computeTopScorers } from "./standings";

function assertEventOpen(status: string) {
  if (["CANCELED", "DRAFT"].includes(status)) {
    throw invalidState("Publica el evento antes de programar partidos (y no debe estar cancelado).");
  }
}

export async function listMatches(ctx: OrganizerContext, eventId: string) {
  const event = await getOwnedEvent(ctx, eventId);
  const [teams, matches, participants] = await Promise.all([
    prisma.team.findMany({ where: { eventId: event.id }, orderBy: { name: "asc" }, select: { id: true, name: true, color: true } }),
    prisma.match.findMany({
      where: { eventId: event.id, organizerId: ctx.organizerId },
      orderBy: [{ round: "asc" }, { scheduledAt: "asc" }],
      include: {
        homeTeam: { select: { id: true, name: true, color: true } },
        awayTeam: { select: { id: true, name: true, color: true } },
        goals: {
          orderBy: [{ minute: "asc" }, { createdAt: "asc" }],
          include: { scorer: { select: { id: true, user: { select: { fullName: true } } } } },
        },
      },
    }),
    prisma.eventParticipant.findMany({
      where: { eventId: event.id, status: { in: ["RESERVED", "PENDING_VALIDATION", "CONFIRMED"] } },
      select: { id: true, user: { select: { fullName: true } }, teamPlayer: { select: { teamId: true } } },
      orderBy: { reservedAt: "asc" },
    }),
  ]);
  const standings = computeStandings(teams, matches);
  const topScorers = computeTopScorers(
    matches.flatMap((m) =>
      m.goals.map((g) => ({
        scorerParticipantId: g.scorerParticipantId,
        isOwnGoal: g.isOwnGoal,
        scorerName: g.scorer?.user.fullName ?? null,
        teamName: g.teamId === m.homeTeamId ? m.homeTeam.name : m.awayTeam.name,
      })),
    ),
  );
  return { event, teams, matches, participants, standings, topScorers };
}

async function getOwnedMatch(ctx: OrganizerContext, matchId: string) {
  assertUuid(matchId, "El partido");
  const match = await prisma.match.findFirst({
    where: { id: matchId, organizerId: ctx.organizerId },
    include: { event: { select: { id: true, status: true } } },
  });
  if (!match) throw notFound("El partido");
  return match;
}

async function assertTeamsInEvent(ctx: OrganizerContext, eventId: string, teamIds: string[]) {
  const count = await prisma.team.count({ where: { id: { in: teamIds }, eventId, organizerId: ctx.organizerId } });
  if (count !== teamIds.length) {
    throw new AppError("VALIDATION_ERROR", "Los equipos deben pertenecer a este evento.", { homeTeamId: "Equipo inválido" });
  }
}

export async function createMatch(ctx: OrganizerContext, eventId: string, input: unknown) {
  const event = await getOwnedEvent(ctx, eventId);
  assertEventOpen(event.status);
  const data = parseInput(matchSchema, input);
  await assertTeamsInEvent(ctx, event.id, [data.homeTeamId, data.awayTeamId]);
  return prisma.$transaction(async (tx) => {
    const match = await tx.match.create({
      data: {
        organizerId: ctx.organizerId,
        eventId: event.id,
        homeTeamId: data.homeTeamId,
        awayTeamId: data.awayTeamId,
        scheduledAt: limaDateTime(data.date, data.time),
        round: data.round,
        field: data.field ?? null,
      },
    });
    await audit(tx, { organizerId: ctx.organizerId, actorId: ctx.userId, action: "match.created", entityType: "Match", entityId: match.id });
    return match;
  });
}

export async function updateMatch(ctx: OrganizerContext, matchId: string, input: unknown) {
  const match = await getOwnedMatch(ctx, matchId);
  assertEventOpen(match.event.status);
  const data = parseInput(matchSchema, input);
  await assertTeamsInEvent(ctx, match.eventId, [data.homeTeamId, data.awayTeamId]);
  const goals = await prisma.goal.count({ where: { matchId } });
  if (goals > 0 && (data.homeTeamId !== match.homeTeamId || data.awayTeamId !== match.awayTeamId)) {
    throw invalidState("El partido ya tiene goles; no se pueden cambiar los equipos.");
  }
  return prisma.match.update({
    where: { id: matchId },
    data: {
      homeTeamId: data.homeTeamId,
      awayTeamId: data.awayTeamId,
      scheduledAt: limaDateTime(data.date, data.time),
      round: data.round,
      field: data.field ?? null,
    },
  });
}

export async function deleteMatch(ctx: OrganizerContext, matchId: string) {
  const match = await getOwnedMatch(ctx, matchId);
  if (match.status === "FINISHED") throw invalidState("No se puede eliminar un partido finalizado; reábrelo primero.");
  await prisma.$transaction(async (tx) => {
    await tx.match.delete({ where: { id: matchId } });
    await audit(tx, { organizerId: ctx.organizerId, actorId: ctx.userId, action: "match.deleted", entityType: "Match", entityId: matchId });
  });
}

const MATCH_TRANSITIONS: Record<string, { from: MatchStatus[]; to: MatchStatus }> = {
  start: { from: ["SCHEDULED"], to: "IN_PROGRESS" },
  finish: { from: ["SCHEDULED", "IN_PROGRESS"], to: "FINISHED" },
  reopen: { from: ["FINISHED", "CANCELED"], to: "IN_PROGRESS" },
  cancel: { from: ["SCHEDULED", "IN_PROGRESS"], to: "CANCELED" },
};

export async function changeMatchStatus(ctx: OrganizerContext, matchId: string, input: unknown) {
  const { action } = parseInput(matchStatusActionSchema, input);
  const match = await getOwnedMatch(ctx, matchId);
  assertEventOpen(match.event.status);
  const transition = MATCH_TRANSITIONS[action]!;
  if (!transition.from.includes(match.status)) throw invalidState("Esta acción no aplica al estado actual del partido.");
  return prisma.$transaction(async (tx) => {
    const updated = await tx.match.update({
      where: { id: matchId },
      data: { status: transition.to, finishedAt: action === "finish" ? new Date() : action === "reopen" ? null : undefined },
    });
    await audit(tx, {
      organizerId: ctx.organizerId,
      actorId: ctx.userId,
      action: `match.${action}`,
      entityType: "Match",
      entityId: matchId,
      metadata: { homeScore: updated.homeScore, awayScore: updated.awayScore },
    });
    return updated;
  });
}

async function recomputeScore(tx: Tx, matchId: string, homeTeamId: string, awayTeamId: string) {
  const grouped = await tx.goal.groupBy({ by: ["teamId"], where: { matchId }, _count: { _all: true } });
  const by = new Map(grouped.map((g) => [g.teamId, g._count._all]));
  return tx.match.update({
    where: { id: matchId },
    data: { homeScore: by.get(homeTeamId) ?? 0, awayScore: by.get(awayTeamId) ?? 0 },
  });
}

export async function addGoal(ctx: OrganizerContext, matchId: string, input: unknown) {
  const match = await getOwnedMatch(ctx, matchId);
  assertEventOpen(match.event.status);
  if (!["SCHEDULED", "IN_PROGRESS"].includes(match.status)) {
    throw invalidState("Reabre el partido para registrar goles.");
  }
  const data = parseInput(goalSchema, input);
  if (data.teamId !== match.homeTeamId && data.teamId !== match.awayTeamId) {
    throw new AppError("VALIDATION_ERROR", "El gol debe acreditarse a uno de los equipos del partido.", { teamId: "Equipo inválido" });
  }
  if (data.scorerParticipantId) {
    const scorer = await prisma.eventParticipant.findFirst({
      where: { id: data.scorerParticipantId, eventId: match.eventId, organizerId: ctx.organizerId },
      select: { id: true },
    });
    if (!scorer) throw new AppError("VALIDATION_ERROR", "El goleador no pertenece al evento.", { scorerParticipantId: "Jugador inválido" });
  }
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "matches" WHERE id = ${matchId}::uuid FOR UPDATE`;
    const goal = await tx.goal.create({
      data: {
        matchId,
        teamId: data.teamId,
        scorerParticipantId: data.scorerParticipantId ?? null,
        minute: data.minute ?? null,
        isOwnGoal: data.isOwnGoal,
      },
    });
    if (match.status === "SCHEDULED") await tx.match.update({ where: { id: matchId }, data: { status: "IN_PROGRESS" } });
    const updated = await recomputeScore(tx, matchId, match.homeTeamId, match.awayTeamId);
    await audit(tx, { organizerId: ctx.organizerId, actorId: ctx.userId, action: "match.goal_added", entityType: "Goal", entityId: goal.id });
    return updated;
  });
}

export async function deleteGoal(ctx: OrganizerContext, goalId: string) {
  assertUuid(goalId, "El gol");
  const goal = await prisma.goal.findFirst({
    where: { id: goalId, match: { organizerId: ctx.organizerId } },
    include: { match: { select: { id: true, status: true, homeTeamId: true, awayTeamId: true } } },
  });
  if (!goal) throw notFound("El gol");
  if (!["SCHEDULED", "IN_PROGRESS"].includes(goal.match.status)) throw invalidState("Reabre el partido para corregir goles.");
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "matches" WHERE id = ${goal.matchId}::uuid FOR UPDATE`;
    await tx.goal.delete({ where: { id: goalId } });
    const updated = await recomputeScore(tx, goal.matchId, goal.match.homeTeamId, goal.match.awayTeamId);
    await audit(tx, { organizerId: ctx.organizerId, actorId: ctx.userId, action: "match.goal_deleted", entityType: "Goal", entityId: goalId });
    return updated;
  });
}

/** Genera un fixture todos contra todos (una vuelta) para los equipos del evento. */
export async function generateRoundRobin(ctx: OrganizerContext, eventId: string, input: { minutesBetween?: number } = {}) {
  const event = await getOwnedEvent(ctx, eventId);
  assertEventOpen(event.status);
  const existing = await prisma.match.count({ where: { eventId: event.id } });
  if (existing > 0) throw invalidState("El evento ya tiene partidos. Elimínalos para generar un fixture nuevo.");
  const teams = await prisma.team.findMany({ where: { eventId: event.id }, orderBy: { createdAt: "asc" }, select: { id: true } });
  if (teams.length < 2) throw invalidState("Crea al menos dos equipos para generar el fixture.");
  const ids: (string | null)[] = teams.map((t) => t.id);
  if (ids.length % 2 === 1) ids.push(null);
  const rounds = ids.length - 1;
  const half = ids.length / 2;
  const gap = Math.min(Math.max(input.minutesBetween ?? 25, 5), 180) * 60_000;
  const rows: { homeTeamId: string; awayTeamId: string; round: number; scheduledAt: Date }[] = [];
  let slot = 0;
  const rotation = [...ids];
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < half; i++) {
      const home = rotation[i];
      const away = rotation[rotation.length - 1 - i];
      if (home && away) {
        rows.push({ homeTeamId: home, awayTeamId: away, round: r + 1, scheduledAt: new Date(event.startsAt.getTime() + slot * gap) });
        slot += 1;
      }
    }
    rotation.splice(1, 0, rotation.pop()!);
  }
  await prisma.match.createMany({
    data: rows.map((r) => ({ ...r, organizerId: ctx.organizerId, eventId: event.id })),
  });
  return rows.length;
}
