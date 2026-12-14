// Flujos 9-11: equipos, partidos y resultados (goles, marcador y tabla).
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@backend/services/prisma";
import { registerForEvent } from "@backend/modules/participants/registration.service";
import { assignParticipantToTeam, createTeam, generateTeams, listTeams } from "@backend/modules/teams/team.service";
import {
  addGoal,
  changeMatchStatus,
  createMatch,
  deleteGoal,
  generateRoundRobin,
  listMatches,
} from "@backend/modules/matches/match.service";
import { getPublicEvent } from "@backend/modules/events/public.service";
import { expectAppError, limaDate, makeOrganizer, makePublishedEvent, makeUser, resetDatabase } from "../support/fixtures";

beforeEach(resetDatabase);

async function eventWithPlayers(count: number, overrides = {}) {
  const org = await makeOrganizer();
  const event = await makePublishedEvent(org.ctx, { price: "0", maxParticipants: 14, teamCount: 2, teamCapacity: 7, ...overrides });
  const players = await Promise.all(Array.from({ length: count }, (_, i) => makeUser(`Jugador Número${i + 1}`)));
  const registrations = [];
  for (const p of players) registrations.push(await registerForEvent(p.id, event.slug));
  return { ...org, event, players, registrations };
}

describe("equipos", () => {
  it("genera los equipos configurados y asigna jugadores respetando la capacidad", async () => {
    const { ctx, event, registrations } = await eventWithPlayers(4, { teamCount: 2, teamCapacity: 2, maxParticipants: 4 });
    expect(await generateTeams(ctx, event.id)).toBe(2);
    expect(await generateTeams(ctx, event.id)).toBe(0); // idempotente

    const { teams, unassigned } = await listTeams(ctx, event.id);
    expect(teams).toHaveLength(2);
    expect(unassigned).toHaveLength(4);

    const [t1] = teams;
    await assignParticipantToTeam(ctx, registrations[0]!.id, { teamId: t1!.id });
    await assignParticipantToTeam(ctx, registrations[1]!.id, { teamId: t1!.id });
    await expectAppError(assignParticipantToTeam(ctx, registrations[2]!.id, { teamId: t1!.id }), "INVALID_STATE");

    // Mover a "sin equipo".
    await assignParticipantToTeam(ctx, registrations[1]!.id, { teamId: null });
    const after = await listTeams(ctx, event.id);
    expect(after.teams.find((t) => t.id === t1!.id)!.players).toHaveLength(1);
  });

  it("no permite nombres de equipo duplicados en el mismo evento", async () => {
    const { ctx, event } = await eventWithPlayers(0);
    await createTeam(ctx, event.id, { name: "Rojos", color: "#b91c1c", capacity: 7 });
    await expectAppError(createTeam(ctx, event.id, { name: "Rojos", color: "#1d4ed8", capacity: 7 }), "CONFLICT");
  });
});

describe("partidos y resultados", () => {
  it("registra goles, recalcula el marcador y la tabla de posiciones", async () => {
    const { ctx, event, registrations } = await eventWithPlayers(4, { format: "TOURNAMENT", teamCount: 3, teamCapacity: 2, maxParticipants: 6 });
    await generateTeams(ctx, event.id);
    const { teams } = await listTeams(ctx, event.id);
    const [a, b, c] = teams;
    await assignParticipantToTeam(ctx, registrations[0]!.id, { teamId: a!.id });

    const created = await generateRoundRobin(ctx, event.id);
    expect(created).toBe(3); // 3 equipos → 3 partidos

    const match = await createMatch(ctx, event.id, {
      homeTeamId: a!.id,
      awayTeamId: b!.id,
      date: limaDate(5),
      time: "20:30",
      round: 9,
    });
    await expectAppError(
      createMatch(ctx, event.id, { homeTeamId: a!.id, awayTeamId: a!.id, date: limaDate(5), time: "20:30" }),
      "VALIDATION_ERROR",
    );

    await addGoal(ctx, match.id, { teamId: a!.id, scorerParticipantId: registrations[0]!.id, minute: 10 });
    await addGoal(ctx, match.id, { teamId: a!.id, scorerParticipantId: registrations[0]!.id, minute: 25 });
    const withThird = await addGoal(ctx, match.id, { teamId: b!.id, minute: 40 });
    expect([withThird.homeScore, withThird.awayScore]).toEqual([2, 1]);
    expect(withThird.status).toBe("IN_PROGRESS");

    // Un gol para un equipo ajeno al partido se rechaza.
    await expectAppError(addGoal(ctx, match.id, { teamId: c!.id }), "VALIDATION_ERROR");

    // Borrar un gol recalcula el marcador.
    const lastGoal = await prisma.goal.findFirstOrThrow({ where: { matchId: match.id, teamId: b!.id } });
    const corrected = await deleteGoal(ctx, lastGoal.id);
    expect([corrected.homeScore, corrected.awayScore]).toEqual([2, 0]);

    const finished = await changeMatchStatus(ctx, match.id, { action: "finish" });
    expect(finished.status).toBe("FINISHED");
    await expectAppError(addGoal(ctx, match.id, { teamId: a!.id }), "INVALID_STATE");

    const { standings, topScorers } = await listMatches(ctx, event.id);
    const leader = standings[0]!;
    expect(leader.id).toBe(a!.id);
    expect(leader.points).toBe(3);
    expect(leader.goalsFor).toBe(2);
    expect(topScorers[0]!.goals).toBe(2);

    // La vista pública muestra resultados sin datos personales.
    const pub = await getPublicEvent(event.slug);
    expect(JSON.stringify(pub)).not.toMatch(/@test\.local/);
  });
});
