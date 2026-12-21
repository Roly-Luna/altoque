"use client";

import { useEffect, useRef, useState } from "react";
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
  const goal = useGoalBanner(current, byId);

  if (state.phase === "finished") return null;

  return (
    <section aria-label="En vivo" className="relative overflow-hidden rounded-3xl bg-[#04331d] p-5 text-white shadow-lift sm:p-7">
      {goal && (
        <div role="status" className="absolute inset-0 z-10 flex animate-pop flex-col items-center justify-center bg-lime text-lime-fg">
          <span className="text-5xl" aria-hidden>
            ⚽
          </span>
          <p className="font-display text-5xl font-extrabold tracking-tight sm:text-6xl">¡GOOOL!</p>
          <p className="mt-1 text-xl font-bold">{goal}</p>
        </div>
      )}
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
        {state.until && <span className="tabular text-white/80">{current ? `Quedan ${clock(state.until.getTime() - now.getTime())}` : `Empieza en ${clock(state.until.getTime() - now.getTime())}`}</span>}
      </div>

      {current ? (
        <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
          <TeamSide team={byId.get(current.home_team_id)} />
          <div>
            <p className="font-display text-5xl font-extrabold tabular sm:text-6xl">
              {current.live ? `${current.home_goals} – ${current.away_goals}` : "VS"}
            </p>
            <p className="mt-1 font-bold text-lime tabular">{state.minute}&apos;</p>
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
      <TeamBadge team={team} className="size-12 text-lg sm:size-14" />
      <span className="w-full truncate text-base font-bold sm:text-lg">{team.name}</span>
    </span>
  );
}

/** Muestra «¡GOOOL!» unos segundos cuando sube el marcador del partido en vivo. */
function useGoalBanner(match: MatchRow | null, teams: Map<string, TeamRow>) {
  const previous = useRef<{ id: string; home: number; away: number } | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const id = match?.live ? match.id : null;
  const home = match?.home_goals ?? 0;
  const away = match?.away_goals ?? 0;
  const homeName = match ? (teams.get(match.home_team_id)?.name ?? "") : "";
  const awayName = match ? (teams.get(match.away_team_id)?.name ?? "") : "";

  useEffect(() => {
    const before = previous.current;
    previous.current = id ? { id, home, away } : null;
    if (!id || !before || before.id !== id) return;
    if (home > before.home) setBanner(homeName);
    else if (away > before.away) setBanner(awayName);
  }, [id, home, away, homeName, awayName]);

  useEffect(() => {
    if (banner === null) return;
    const timer = setTimeout(() => setBanner(null), 4500);
    return () => clearTimeout(timer);
  }, [banner]);

  return banner;
}
