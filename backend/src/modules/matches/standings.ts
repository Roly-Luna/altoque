// Cálculo puro de tabla de posiciones y goleadores (sin acceso a BD).

export interface StandingTeam {
  id: string;
  name: string;
  color: string;
}

export interface StandingMatch {
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  status: string;
}

export interface StandingRow extends StandingTeam {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
}

/** Victoria 3, empate 1, derrota 0. Orden: puntos, diferencia, goles a favor, nombre. */
export function computeStandings(teams: StandingTeam[], matches: StandingMatch[]): StandingRow[] {
  const rows = new Map<string, StandingRow>(
    teams.map((t) => [
      t.id,
      { ...t, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points: 0 },
    ]),
  );
  for (const m of matches) {
    if (m.status !== "FINISHED") continue;
    const home = rows.get(m.homeTeamId);
    const away = rows.get(m.awayTeamId);
    if (!home || !away) continue;
    home.played += 1;
    away.played += 1;
    home.goalsFor += m.homeScore;
    home.goalsAgainst += m.awayScore;
    away.goalsFor += m.awayScore;
    away.goalsAgainst += m.homeScore;
    if (m.homeScore > m.awayScore) {
      home.won += 1;
      home.points += 3;
      away.lost += 1;
    } else if (m.homeScore < m.awayScore) {
      away.won += 1;
      away.points += 3;
      home.lost += 1;
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += 1;
      away.points += 1;
    }
  }
  return [...rows.values()]
    .map((r) => ({ ...r, goalDifference: r.goalsFor - r.goalsAgainst }))
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.goalDifference - a.goalDifference ||
        b.goalsFor - a.goalsFor ||
        a.name.localeCompare(b.name, "es"),
    );
}

export interface ScorerGoal {
  scorerParticipantId: string | null;
  isOwnGoal: boolean;
  scorerName: string | null;
  teamName: string | null;
}

export function computeTopScorers(goals: ScorerGoal[], limit = 10) {
  const tally = new Map<string, { name: string; team: string | null; goals: number }>();
  for (const g of goals) {
    if (!g.scorerParticipantId || g.isOwnGoal || !g.scorerName) continue;
    const row = tally.get(g.scorerParticipantId) ?? { name: g.scorerName, team: g.teamName, goals: 0 };
    row.goals += 1;
    tally.set(g.scorerParticipantId, row);
  }
  return [...tally.values()].sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name, "es")).slice(0, limit);
}

/** Nombre público: "Carlos Mendoza Ríos" -> "Carlos M." (no expone el nombre completo). */
export function publicName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0]!;
  return `${parts[0]} ${parts[1]![0]!.toUpperCase()}.`;
}
