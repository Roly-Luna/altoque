// Sorteo de equipos (lógica pura: la usan el panel y las pruebas).
import type { RosterEntry } from "./share-text";

/** Mezcla con Fisher-Yates. `random` se puede fijar en las pruebas. */
function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/**
 * Reparte a los jugadores en `count` equipos parejos: primero un arquero por equipo (si hay),
 * luego el resto al azar, siempre al equipo con menos jugadores.
 */
export function drawTeams(players: RosterEntry[], count: number, random: () => number = Math.random): RosterEntry[][] {
  const teams: RosterEntry[][] = Array.from({ length: Math.max(1, count) }, () => []);
  const keepers = shuffle(players.filter((p) => p.keeper), random);
  const others = shuffle(players.filter((p) => !p.keeper), random);
  const smallest = () => teams.reduce((min, t) => (t.length < min.length ? t : min), teams[0]!);
  keepers.forEach((k, i) => (i < teams.length ? teams[i]! : smallest()).push(k));
  for (const p of others) smallest().push(p);
  return teams;
}
