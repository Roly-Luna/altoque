// Lógica pura de torneos (todos contra todos): calendario, tiempos y tabla de posiciones.

export const MAX_TEAMS = 16;
export const MIN_MATCH_MINUTES = 3;
export const MAX_MATCH_MINUTES = 120;

export interface Pairing {
  leg: number;
  home: number; // índice del equipo
  away: number;
}

/** Método del círculo. Con ida y vuelta se repiten los cruces invirtiendo la localía. */
export function roundRobin(teamCount: number, legs: 1 | 2): Pairing[] {
  const slots: (number | null)[] = Array.from({ length: teamCount }, (_, i) => i);
  if (slots.length % 2) slots.push(null); // descansa
  const first: Pairing[] = [];
  for (let round = 0; round < slots.length - 1; round++) {
    for (let i = 0; i < slots.length / 2; i++) {
      const a = slots[i]!;
      const b = slots[slots.length - 1 - i]!;
      if (a === null || b === null) continue;
      first.push(round % 2 ? { leg: 1, home: b, away: a } : { leg: 1, home: a, away: b });
    }
    slots.splice(1, 0, slots.pop()!);
  }
  if (legs === 1) return first;
  return [...first, ...first.map((m) => ({ leg: 2, home: m.away, away: m.home }))];
}

export interface PlanInput {
  teams: number;
  legs: 1 | 2;
  totalMinutes: number;
  breakMinutes: number;
  /** null = automático */
  matchMinutes: number | null;
}

export interface Plan {
  matches: number;
  matchesPerTeam: number;
  minutes: number;
  maxMinutes: number; // lo máximo que entra en la reserva
  neededMinutes: number;
  totalMinutes: number;
  fits: boolean;
}

/**
 * Reparte la reserva entre los partidos. En automático usa el mayor tiempo que entra,
 * redondeado hacia abajo a múltiplos de 5 (deja margen). Ej.: 2 h, 3 equipos, ida y vuelta,
 * 1 min de descanso → 6 partidos de 15 min.
 */
export function planTournament({ teams, legs, totalMinutes, breakMinutes, matchMinutes }: PlanInput): Plan {
  const matches = ((teams * (teams - 1)) / 2) * legs;
  const breaks = Math.max(matches - 1, 0) * breakMinutes;
  const maxMinutes = matches ? Math.min(Math.max(Math.floor((totalMinutes - breaks) / matches), 0), MAX_MATCH_MINUTES) : 0;
  const auto = maxMinutes >= 10 ? Math.floor(maxMinutes / 5) * 5 : maxMinutes;
  const minutes = matchMinutes ?? auto;
  const neededMinutes = matches * minutes + breaks;
  return {
    matches,
    matchesPerTeam: Math.max(teams - 1, 0) * legs,
    minutes,
    maxMinutes,
    neededMinutes,
    totalMinutes,
    fits: matches > 0 && minutes >= MIN_MATCH_MINUTES && neededMinutes <= totalMinutes,
  };
}

/** Explica por qué un plan no entra en la reserva, o null si todo está bien. */
export function planProblem(plan: Plan): string | null {
  if (plan.matches === 0) return "Agrega al menos 2 equipos.";
  if (plan.fits) return null;
  if (plan.maxMinutes < MIN_MATCH_MINUTES) {
    return `No entran ${plan.matches} partidos en ${plan.totalMinutes} minutos de cancha. Reserva más tiempo, juega solo ida o reduce equipos.`;
  }
  return `${plan.matches} partidos de ${plan.minutes} min necesitan ${plan.neededMinutes} min y tu reserva es de ${plan.totalMinutes} min. Máximo ${plan.maxMinutes} min por partido.`;
}

export const matchStart = (startsAt: Date, index: number, minutes: number, breakMinutes: number) =>
  new Date(startsAt.getTime() + index * (minutes + breakMinutes) * 60_000);

export interface StandingMatch {
  home_team_id: string;
  away_team_id: string;
  home_goals: number | null;
  away_goals: number | null;
}

export interface StandingRow<T> {
  team: T;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

/** Victoria 3, empate 1. Orden: puntos, diferencia de goles, goles a favor, nombre. */
export function computeStandings<T extends { id: string; name: string }>(teams: T[], matches: StandingMatch[]): StandingRow<T>[] {
  const rows = new Map(teams.map((team) => [team.id, { team, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 }]));
  const add = (id: string, scored: number, conceded: number) => {
    const row = rows.get(id);
    if (!row) return;
    row.played += 1;
    row.goalsFor += scored;
    row.goalsAgainst += conceded;
    if (scored > conceded) {
      row.won += 1;
      row.points += 3;
    } else if (scored === conceded) {
      row.drawn += 1;
      row.points += 1;
    } else row.lost += 1;
  };
  for (const m of matches) {
    if (m.home_goals === null || m.away_goals === null) continue;
    add(m.home_team_id, m.home_goals, m.away_goals);
    add(m.away_team_id, m.away_goals, m.home_goals);
  }
  return [...rows.values()].sort(
    (a, b) =>
      b.points - a.points ||
      b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst) ||
      b.goalsFor - a.goalsFor ||
      a.team.name.localeCompare(b.team.name, "es"),
  );
}
