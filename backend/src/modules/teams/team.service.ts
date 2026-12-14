// Equipos del evento: creación, capacidades, asignación y traspaso de jugadores.
import { prisma } from "../../services/prisma";
import { audit } from "../../services/audit";
import { AppError, invalidState, isUniqueViolation, notFound } from "../../utils/errors";
import { assertUuid, parseInput } from "../../validators/parse";
import { teamAssignmentSchema, teamSchema } from "@shared/validators";
import type { OrganizerContext } from "../organizers/organizer.service";
import { getOwnedEvent } from "../events/event.service";

export const TEAM_COLORS = ["#166534", "#1d4ed8", "#b91c1c", "#ca8a04", "#7c3aed", "#0f766e", "#c2410c", "#334155"];
const DEFAULT_NAMES = ["Verde", "Azul", "Rojo", "Amarillo", "Morado", "Turquesa", "Naranja", "Gris"];

function assertEditable(status: string) {
  if (["FINISHED", "CANCELED"].includes(status)) throw invalidState("El evento está cerrado; no se pueden editar equipos.");
}

export async function listTeams(ctx: OrganizerContext, eventId: string) {
  const event = await getOwnedEvent(ctx, eventId);
  const [teams, participants] = await Promise.all([
    prisma.team.findMany({
      where: { eventId: event.id, organizerId: ctx.organizerId },
      orderBy: { createdAt: "asc" },
      include: {
        players: {
          orderBy: { createdAt: "asc" },
          include: {
            participant: {
              select: { id: true, status: true, user: { select: { fullName: true, profile: { select: { position: true } } } } },
            },
          },
        },
      },
    }),
    prisma.eventParticipant.findMany({
      where: { eventId: event.id, status: { in: ["RESERVED", "PENDING_VALIDATION", "CONFIRMED"] } },
      orderBy: { reservedAt: "asc" },
      select: {
        id: true,
        status: true,
        user: { select: { fullName: true, profile: { select: { position: true } } } },
        teamPlayer: { select: { teamId: true } },
      },
    }),
  ]);
  return { event, teams, unassigned: participants.filter((p) => !p.teamPlayer) , participants };
}

async function getOwnedTeam(ctx: OrganizerContext, teamId: string) {
  assertUuid(teamId, "El equipo");
  const team = await prisma.team.findFirst({
    where: { id: teamId, organizerId: ctx.organizerId },
    include: { event: { select: { id: true, status: true } } },
  });
  if (!team) throw notFound("El equipo");
  return team;
}

export async function createTeam(ctx: OrganizerContext, eventId: string, input: unknown) {
  const event = await getOwnedEvent(ctx, eventId);
  assertEditable(event.status);
  const data = parseInput(teamSchema, input);
  try {
    return await prisma.$transaction(async (tx) => {
      const team = await tx.team.create({ data: { ...data, eventId: event.id, organizerId: ctx.organizerId } });
      await audit(tx, { organizerId: ctx.organizerId, actorId: ctx.userId, action: "team.created", entityType: "Team", entityId: team.id });
      return team;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError("CONFLICT", "Ya existe un equipo con ese nombre.", { name: "Nombre repetido" });
    throw error;
  }
}

/** Crea los equipos que falten según la configuración del evento. */
export async function generateTeams(ctx: OrganizerContext, eventId: string) {
  const event = await getOwnedEvent(ctx, eventId);
  assertEditable(event.status);
  const existing = await prisma.team.findMany({ where: { eventId: event.id }, select: { name: true } });
  const target = Math.max(event.teamCount, 2);
  const names = new Set(existing.map((t) => t.name));
  const toCreate: { name: string; color: string }[] = [];
  for (let i = 0; existing.length + toCreate.length < target && i < 64; i++) {
    const name = i < DEFAULT_NAMES.length ? `Equipo ${DEFAULT_NAMES[i]}` : `Equipo ${i + 1}`;
    if (!names.has(name)) toCreate.push({ name, color: TEAM_COLORS[i % TEAM_COLORS.length]! });
  }
  if (toCreate.length === 0) return 0;
  await prisma.team.createMany({
    data: toCreate.map((t) => ({ ...t, capacity: event.teamCapacity, eventId: event.id, organizerId: ctx.organizerId })),
  });
  return toCreate.length;
}

export async function updateTeam(ctx: OrganizerContext, teamId: string, input: unknown) {
  const team = await getOwnedTeam(ctx, teamId);
  assertEditable(team.event.status);
  const data = parseInput(teamSchema, input);
  const players = await prisma.teamPlayer.count({ where: { teamId } });
  if (data.capacity < players) {
    throw new AppError("VALIDATION_ERROR", "La capacidad es menor que los jugadores asignados.", {
      capacity: `Hay ${players} jugadores asignados`,
    });
  }
  try {
    return await prisma.team.update({ where: { id: teamId }, data });
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError("CONFLICT", "Ya existe un equipo con ese nombre.", { name: "Nombre repetido" });
    throw error;
  }
}

export async function deleteTeam(ctx: OrganizerContext, teamId: string) {
  const team = await getOwnedTeam(ctx, teamId);
  assertEditable(team.event.status);
  const matches = await prisma.match.count({ where: { OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }] } });
  if (matches > 0) throw invalidState("El equipo tiene partidos registrados; elimina primero esos partidos.");
  await prisma.$transaction(async (tx) => {
    await tx.team.delete({ where: { id: teamId } });
    await audit(tx, { organizerId: ctx.organizerId, actorId: ctx.userId, action: "team.deleted", entityType: "Team", entityId: teamId });
  });
}

/** Asigna, mueve (teamId nuevo) o quita (teamId null) a un jugador. */
export async function assignParticipantToTeam(ctx: OrganizerContext, participantId: string, input: unknown) {
  assertUuid(participantId, "El participante");
  const { teamId } = parseInput(teamAssignmentSchema, input);
  const participant = await prisma.eventParticipant.findFirst({
    where: { id: participantId, organizerId: ctx.organizerId },
    include: { event: { select: { id: true, status: true } } },
  });
  if (!participant) throw notFound("El participante");
  assertEditable(participant.event.status);
  if (!["RESERVED", "PENDING_VALIDATION", "CONFIRMED"].includes(participant.status)) {
    throw invalidState("Solo se pueden asignar jugadores con inscripción activa.");
  }
  if (teamId === null) {
    await prisma.teamPlayer.deleteMany({ where: { participantId } });
    return null;
  }
  return prisma.$transaction(async (tx) => {
    // Bloquea el equipo destino para respetar su capacidad ante cambios simultáneos.
    const locked = await tx.$queryRaw<{ id: string; capacity: number; event_id: string; organizer_id: string }[]>`
      SELECT id, capacity, event_id, organizer_id FROM "teams" WHERE id = ${teamId}::uuid FOR UPDATE`;
    const team = locked[0];
    if (!team || team.organizer_id !== ctx.organizerId || team.event_id !== participant.eventId) throw notFound("El equipo");
    const current = await tx.teamPlayer.findUnique({ where: { participantId } });
    if (current?.teamId === teamId) return current;
    const count = await tx.teamPlayer.count({ where: { teamId } });
    if (count >= team.capacity) throw invalidState("El equipo ya completó su capacidad.");
    const assignment = current
      ? await tx.teamPlayer.update({ where: { participantId }, data: { teamId } })
      : await tx.teamPlayer.create({ data: { participantId, teamId } });
    await audit(tx, {
      organizerId: ctx.organizerId,
      actorId: ctx.userId,
      action: current ? "team.player_moved" : "team.player_assigned",
      entityType: "TeamPlayer",
      entityId: assignment.id,
      metadata: { teamId, from: current?.teamId ?? null },
    });
    return assignment;
  });
}
