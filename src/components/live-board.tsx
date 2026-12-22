"use client";

import { useEffect, useState } from "react";
import { Radio, Timer } from "lucide-react";
import type { MatchRow, TeamRow } from "@/server/tournaments";
import { liveState } from "@/lib/tournament";
import { TeamBadge } from "./team-badge";

interface Props {
  teams: TeamRow[];
  matches: MatchRow[];
  startsAt: string;
  minutes: number;
  breakMinutes: number;
  delayMinutes: number;
}

const clock = (ms: number) => {
  const total = Math.max(0, Math.round(ms / 1000));
  if (total >= 3600) return `${Math.floor(total / 3600)} h ${Math.floor((total % 3600) / 60)} min`;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

/** Lo que pasa ahora en el torneo: partido en juego con minuto y marcador, descanso y próximo partido. */
export function LiveBoard({ teams, matches, startsAt, minutes, breakMinutes, delayMinutes }: Props) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const byId = new Map(teams.map((t) => [t.id, t]));
  const state = liveState(matches, { startsAt: new Date(startsAt), minutes, breakMinutes, delayMinutes }, now);
  const current = state.current !== null ? matches[state.current]! : null;
  const next = state.next !== null ? matches[state.next]! : null;

  if (state.phase === "finished") return null;

  return (
    <section aria-label="En vivo" className="relative overflow-hidden rounded-3xl bg-[#04331d] p-5 text-white shadow-lift sm:p-7">
      <div className="flex items-center justify-between gap-3 text-sm font-bold">
        {current ? (
          <span className="inline-flex items-center gap-2 rounded-full bg-bad px-3 py-1 text-white">
            <Radio className="size-4 animate-pulse" aria-hidden /> EN VIVO · Partido {state.current! + 1}
          </span>
        ) : (
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1">
            <Timer className="size-4" aria-hidden /> {state.phase === "before" ? "Empieza pronto" : "Descanso"}
          </span>
        )}
        {state.until && <span className="tabular text-white/80" suppressHydrationWarning>{current ? `Quedan ${clock(state.until.getTime() - now.getTime())}` : `Empieza en ${clock(state.until.getTime() - now.getTime())}`}</span>}
      </div>

      {current ? (
        <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
          <TeamSide team={byId.get(current.home_team_id)} />
          <div>
            <p key={`${current.home_goals}:${current.away_goals}`} aria-live="polite" className="animate-pop font-display text-5xl font-extrabold tabular sm:text-6xl">
              {current.live ? `${current.home_goals} – ${current.away_goals}` : "VS"}
            </p>
            <p className="mt-1 font-bold text-lime tabular" suppressHydrationWarning>{state.minute}&apos;</p>
          </div>
          <TeamSide team={byId.get(current.away_team_id)} />
        </div>
      ) : (
        next && (
          <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
            <TeamSide team={byId.get(next.home_team_id)} />
            <p className="font-display text-3xl font-extrabold text-white/70">VS</p>
            <TeamSide team={byId.get(next.away_team_id)} />
          </div>
        )
      )}

      {current && next && (
        <p className="mt-5 border-t border-white/15 pt-3 text-center text-sm text-white/80">
          Después: <strong className="text-white">{byId.get(next.home_team_id)?.name}</strong> vs. <strong className="text-white">{byId.get(next.away_team_id)?.name}</strong>
        </p>
      )}
    </section>
  );
}

function TeamSide({ team }: { team?: TeamRow }) {
  if (!team) return <span />;
  return (
    <span className="flex min-w-0 flex-col items-center gap-2">
      <TeamBadge team={team} className="size-14 sm:size-16" />
      <span className="w-full truncate text-base font-bold sm:text-lg">{team.name}</span>
    </span>
  );
}
