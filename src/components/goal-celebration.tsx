"use client";

import { useEffect, useRef, useState } from "react";
import type { MatchRow, TeamRow } from "@/server/tournaments";
import { TeamBadge } from "./team-badge";

type Score = { home: number; away: number; live: boolean };

/** Cartel de «¡GOOOL!» para todos los que miran el torneo: aparece solo, cuando sube el marcador de un partido en vivo. */
export function GoalCelebration({ teams, matches }: { teams: TeamRow[]; matches: MatchRow[] }) {
  const previous = useRef<Map<string, Score> | null>(null);
  const [goal, setGoal] = useState<{ team: TeamRow; text: string; key: string } | null>(null);

  useEffect(() => {
    const before = previous.current;
    previous.current = new Map(matches.map((m) => [m.id, { home: m.home_goals ?? 0, away: m.away_goals ?? 0, live: m.live }]));
    if (!before) return;
    for (const m of matches) {
      const old = before.get(m.id);
      // Solo goles en vivo: anotar un resultado a mano no es un gol en este momento.
      if (!old?.live) continue;
      const [home, away] = [m.home_goals ?? 0, m.away_goals ?? 0];
      const scorer = home > old.home ? m.home_team_id : away > old.away ? m.away_team_id : null;
      const team = teams.find((t) => t.id === scorer);
      if (!team) continue;
      const name = (id: string) => teams.find((t) => t.id === id)?.name ?? "";
      setGoal({ team, text: `${name(m.home_team_id)} ${home} – ${away} ${name(m.away_team_id)}`, key: `${m.id}:${home}:${away}` });
    }
  }, [matches, teams]);

  useEffect(() => {
    if (!goal) return;
    const timer = setTimeout(() => setGoal(null), 4500);
    return () => clearTimeout(timer);
  }, [goal]);

  if (!goal) return null;
  return (
    <div key={goal.key} role="status" onClick={() => setGoal(null)} className="fixed inset-0 z-50 m-0! flex animate-fade items-center justify-center overflow-hidden bg-black/55 p-4">
      <div className="relative w-full max-w-md animate-pop rounded-[2rem] bg-lime px-6 py-9 text-center text-lime-fg shadow-2xl">
        <span className="goal-ball inline-block text-6xl" aria-hidden>
          ⚽
        </span>
        <p className="goal-text font-display text-6xl font-extrabold tracking-tight sm:text-7xl">¡GOOOL!</p>
        <p className="mt-4 flex items-center justify-center gap-3 text-2xl font-extrabold">
          <TeamBadge team={goal.team} className="size-12" />
          <span className="min-w-0 truncate">{goal.team.name}</span>
        </p>
        <p className="mt-2 text-lg font-bold tabular">{goal.text}</p>
      </div>
    </div>
  );
}
