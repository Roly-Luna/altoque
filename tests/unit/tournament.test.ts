import { describe, expect, it } from "vitest";
import { computeStandings, isTournamentDay, liveState, planProblem, planTournament, roundRobin } from "@/lib/tournament";

describe("roundRobin", () => {
  it.each([2, 3, 4, 5, 8, 16])("con %i equipos todos se cruzan exactamente una vez", (n) => {
    const pairs = roundRobin(n, 1).map((m) => [m.home, m.away].sort((a, b) => a - b).join("-"));
    expect(pairs).toHaveLength((n * (n - 1)) / 2);
    expect(new Set(pairs).size).toBe(pairs.length);
  });
  it("ida y vuelta invierte la localía", () => {
    const pairs = roundRobin(3, 2).map((m) => `${m.home}-${m.away}`);
    expect(pairs).toHaveLength(6);
    expect(new Set(pairs).size).toBe(6);
  });
});

describe("planTournament", () => {
  const base = { teams: 3, legs: 2 as const, totalMinutes: 120, breakMinutes: 1, matchMinutes: null };
  it("2 horas, 3 equipos, ida y vuelta: 6 partidos de 15 min, 4 por equipo", () => {
    expect(planTournament(base)).toMatchObject({ matches: 6, matchesPerTeam: 4, minutes: 15, neededMinutes: 95, fits: true });
  });
  it("el tiempo automático baja al agregar equipos", () => {
    expect(planTournament({ ...base, teams: 4 }).minutes).toBeLessThan(15);
  });
  it("rechaza un tiempo que no entra en la reserva e indica el máximo", () => {
    const plan = planTournament({ ...base, matchMinutes: 20 });
    expect(plan.fits).toBe(false);
    expect(planProblem(plan)).toContain("Máximo 19 min");
    expect(planTournament({ ...base, matchMinutes: 19 }).fits).toBe(true);
  });
  it("avisa si no entran los partidos ni al mínimo", () => {
    expect(planProblem(planTournament({ ...base, teams: 12 }))).toContain("No entran");
  });
});

describe("computeStandings", () => {
  const teams = ["a", "b", "c"].map((id) => ({ id, name: id.toUpperCase() }));
  const match = (home_team_id: string, away_team_id: string, home_goals: number | null, away_goals: number | null) => ({ home_team_id, away_team_id, home_goals, away_goals });
  it("suma 3/1/0, ignora partidos sin jugar y desempata por diferencia de goles", () => {
    const rows = computeStandings(teams, [match("a", "b", 1, 0), match("c", "b", 3, 0), match("a", "c", 2, 2), match("b", "a", null, null)]);
    expect(rows.map((r) => [r.team.id, r.points, r.played])).toEqual([["c", 4, 2], ["a", 4, 2], ["b", 0, 2]]);
  });
});

describe("torneo en vivo", () => {
  const startsAt = new Date("2026-12-12T19:00:00-05:00");
  const t = { startsAt, minutes: 15, breakMinutes: 1, delayMinutes: 0 };
  const at = (hhmm: string) => new Date(`2026-12-12T${hhmm}:00-05:00`);
  const pending = () => Array.from({ length: 3 }, () => ({ home_goals: null as number | null, live: false }));

  it("antes, durante y entre partidos según el horario", () => {
    expect(liveState(pending(), t, at("18:50"))).toMatchObject({ phase: "before", next: 0 });
    expect(liveState(pending(), t, at("19:05"))).toMatchObject({ phase: "playing", current: 0, next: 1, minute: 6 });
  });

  it("el partido marcado en vivo manda, y el atraso corre todo el horario", () => {
    const matches = pending();
    matches[1] = { home_goals: 2, live: true };
    matches[0] = { home_goals: 1, live: false };
    expect(liveState(matches, { ...t, delayMinutes: 10 }, at("19:30"))).toMatchObject({ phase: "playing", current: 1, next: 2, minute: 5 });
  });

  it("con todos los resultados, terminó; un partido en vivo no cuenta en la tabla", () => {
    expect(liveState([{ home_goals: 1 }, { home_goals: 0 }], t, at("19:05")).phase).toBe("finished");
    const rows = computeStandings(
      [
        { id: "a", name: "A" },
        { id: "b", name: "B" },
      ],
      [{ home_team_id: "a", away_team_id: "b", home_goals: 3, away_goals: 0, live: true }],
    );
    expect(rows.every((r) => r.played === 0)).toBe(true);
  });

  it("es el día del torneo desde 3 horas antes", () => {
    const day = { starts_at: startsAt, ends_at: at("21:00") };
    expect(isTournamentDay(day, at("16:30"))).toBe(true);
    expect(isTournamentDay(day, at("15:30"))).toBe(false);
  });
});
