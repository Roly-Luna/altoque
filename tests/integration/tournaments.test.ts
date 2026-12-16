import { describe, expect, it } from "vitest";
import { addTeam, createTournament, deleteTournament, getOwnedTournament, getPublicTournament, removeTeam, updateMatch, updateTeam, updateTournament } from "@/server/tournaments";
import { futureInput, JPEG, makeOrganizer } from "../support/factories";

const input = (overrides: Record<string, unknown> = {}) => ({
  ...futureInput({ name: "Copa", startTime: "19:00", endTime: "21:00" }),
  legs: 2,
  matchMinutes: null,
  breakMinutes: 1,
  teams: ["Rojos", "Azules", "Verdes"],
  ...overrides,
});

async function make(overrides = {}) {
  const organizer = await makeOrganizer();
  const { id, slug } = await createTournament(organizer, input(overrides));
  return { organizer, id, slug, detail: () => getOwnedTournament(organizer.id, id) };
}

describe("torneos", () => {
  it("crea equipos y calendario", async () => {
    const { detail, slug } = await make();
    const { teams, matches } = await detail();
    expect(teams.map((t) => t.name)).toEqual(["Rojos", "Azules", "Verdes"]);
    expect(matches).toHaveLength(6);
    expect((await getPublicTournament(slug))!.matches).toHaveLength(6);
  });

  it("valida que los partidos entren en la reserva y que no haya nombres repetidos", async () => {
    await expect(make({ matchMinutes: 30 })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(make({ teams: ["Rojos", "rojos"] })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    const { organizer, id } = await make();
    await expect(updateTournament(organizer.id, id, input({ endTime: "19:10" }))).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(addTeam(organizer.id, id, "AZULES")).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("agregar y quitar equipos o cambiar el formato rearma el calendario", async () => {
    const { organizer, id, detail } = await make();
    const team = await addTeam(organizer.id, id, "Negros", JPEG);
    expect((await detail()).matches).toHaveLength(12);
    expect((await detail()).teams.at(-1)!.logo_v).toBe(JPEG.buffer.length);
    await updateTeam(organizer.id, team.id, "Blancos", undefined);
    expect((await detail()).teams.at(-1)).toMatchObject({ name: "Blancos", logo_v: JPEG.buffer.length });
    await updateTeam(organizer.id, team.id, "Blancos", null);
    expect((await detail()).teams.at(-1)!.logo_v).toBeNull();
    await removeTeam(organizer.id, team.id);
    await updateTournament(organizer.id, id, input({ legs: 1 }));
    expect((await detail()).matches).toHaveLength(3);
  });

  it("guarda y borra resultados, y con resultados protege el calendario", async () => {
    const { organizer, id, detail } = await make();
    const match = (await detail()).matches[0]!;
    await updateMatch(organizer.id, match.id, { homeGoals: 2, awayGoals: 1 });
    expect((await detail()).matches[0]).toMatchObject({ home_goals: 2, away_goals: 1 });
    await expect(addTeam(organizer.id, id, "Negros")).rejects.toMatchObject({ code: "INVALID_STATE" });
    await expect(updateTournament(organizer.id, id, input({ legs: 1 }))).rejects.toMatchObject({ code: "INVALID_STATE" });
    await updateTournament(organizer.id, id, input({ startTime: "18:00" })); // mover la hora sí se puede
    expect((await detail()).matches[0]).toMatchObject({ home_goals: 2 });
    await expect(updateMatch(organizer.id, match.id, { homeGoals: 2, awayGoals: null })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await updateMatch(organizer.id, match.id, { homeGoals: null, awayGoals: null });
    await addTeam(organizer.id, id, "Negros");
  });

  it("cambia el orden de los partidos", async () => {
    const { organizer, detail } = await make();
    const ids = (await detail()).matches.map((m) => m.id);
    await updateMatch(organizer.id, ids[0]!, { move: "up" });
    await updateMatch(organizer.id, ids[1]!, { move: "up" });
    expect((await detail()).matches.map((m) => m.id)).toEqual([ids[1], ids[0], ...ids.slice(2)]);
  });

  it("otro organizador no puede ver ni modificar el torneo", async () => {
    const { id, detail } = await make();
    const { teams, matches } = await detail();
    const other = await makeOrganizer();
    const denied = { code: "NOT_FOUND" };
    await expect(getOwnedTournament(other.id, id)).rejects.toMatchObject(denied);
    await expect(updateTournament(other.id, id, input())).rejects.toMatchObject(denied);
    await expect(addTeam(other.id, id, "X")).rejects.toMatchObject(denied);
    await expect(updateTeam(other.id, teams[0]!.id, "X", undefined)).rejects.toMatchObject(denied);
    await expect(removeTeam(other.id, teams[0]!.id)).rejects.toMatchObject(denied);
    await expect(updateMatch(other.id, matches[0]!.id, { homeGoals: 1, awayGoals: 0 })).rejects.toMatchObject(denied);
    await expect(deleteTournament(other.id, id)).rejects.toMatchObject(denied);
  });
});
