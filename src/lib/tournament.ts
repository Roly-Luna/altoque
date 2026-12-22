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
  /** En juego: todavía no cuenta en la tabla. */
  live?: boolean;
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
    if (m.home_goals === null || m.away_goals === null || m.live) continue;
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

export interface LiveState {
  phase: "before" | "playing" | "break" | "finished";
  /** Partido en juego (índice), si hay. */
  current: number | null;
  /** Próximo partido (índice), si hay. */
  next: number | null;
  /** Minuto de juego del partido actual (1 en adelante). */
  minute: number;
  /** Momento en que termina el partido actual o empieza el próximo. */
  until: Date | null;
}

/**
 * Qué pasa ahora en el torneo. Manda el partido marcado «en vivo»; si no hay, se guía por el horario
 * (corrido por el atraso). Como en la cancha: si un partido se adelantó y ya tiene resultado, se pasa al siguiente.
 */
export function liveState(
  matches: { home_goals: number | null; live?: boolean }[],
  t: { startsAt: Date; minutes: number; breakMinutes: number; delayMinutes: number },
  now = new Date(),
): LiveState {
  const base = new Date(t.startsAt.getTime() + t.delayMinutes * 60_000);
  const start = (i: number) => matchStart(base, i, t.minutes, t.breakMinutes);
  const end = (i: number) => new Date(start(i).getTime() + t.minutes * 60_000);
  const done = (i: number) => matches[i]!.home_goals !== null && !matches[i]!.live;
  const firstPending = () => {
    const i = matches.findIndex((m, j) => !done(j));
    return i === -1 ? null : i;
  };
  const minuteOf = (i: number) => Math.min(Math.max(Math.floor((now.getTime() - start(i).getTime()) / 60_000) + 1, 1), t.minutes);

  const flagged = matches.findIndex((m) => m.live);
  if (flagged !== -1) {
    const next = matches.findIndex((m, j) => j > flagged && !done(j));
    return { phase: "playing", current: flagged, next: next === -1 ? null : next, minute: minuteOf(flagged), until: end(flagged) };
  }
  const pending = firstPending();
  if (pending === null) return { phase: "finished", current: null, next: null, minute: 0, until: null };
  if (now < start(pending)) return { phase: pending === 0 ? "before" : "break", current: null, next: pending, minute: 0, until: start(pending) };
  if (now < end(pending)) {
    const next = matches.findIndex((m, j) => j > pending && !done(j));
    return { phase: "playing", current: pending, next: next === -1 ? null : next, minute: minuteOf(pending), until: end(pending) };
  }
  // El horario ya pasó y falta el resultado: se muestra como «por jugarse» hasta que lo anoten.
  return { phase: "break", current: null, next: pending, minute: 0, until: null };
}

/** Es el día del torneo (desde 3 h antes hasta 3 h después): se muestra el panel en vivo. */
export function isTournamentDay(t: { starts_at: Date; ends_at: Date }, now = new Date()) {
  const margin = 3 * 3600_000;
  return now.getTime() > t.starts_at.getTime() - margin && now.getTime() < t.ends_at.getTime() + margin;
}

/** Todos los partidos tienen resultado y ninguno está en juego. */
export const isFinished = (matches: { home_goals: number | null; live?: boolean }[]) => matches.length > 0 && matches.every((m) => m.home_goals !== null && !m.live);

/** Los dos primeros quedaron iguales en todo lo que ordena la tabla. */
export function tiedForFirst(rows: StandingRow<unknown>[]): boolean {
  const [a, b] = rows;
  return !!a && !!b && a.points === b.points && a.goalsFor === b.goalsFor && a.goalsAgainst === b.goalsAgainst;
}
