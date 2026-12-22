"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { LiveSnapshot } from "@/server/tournaments";
import { api } from "@/lib/api";
import { formatTime } from "@/lib/format";
import { isTournamentDay, matchStart } from "@/lib/tournament";
import { Fixture } from "./fixture";
import { GoalCelebration } from "./goal-celebration";
import { LiveBoard } from "./live-board";
import { Podium } from "./podium";
import { StandingsTable } from "./standings-table";

interface Props {
  slug: string;
  name: string;
  initial: LiveSnapshot;
  startsAt: string;
  endsAt: string;
  breakMinutes: number;
  showLegs: boolean;
  /** Datos del torneo: van debajo del marcador, que es lo que más se mira. */
  children: ReactNode;
}

/** Torneo para quien mira: marcador, tabla y partidos se actualizan solos, sin recargar la página. */
export function TournamentLive({ slug, name, initial, startsAt, endsAt, breakMinutes, showLegs, children }: Props) {
  const [data, setData] = useState(initial);
  const [offline, setOffline] = useState(false);
  const { teams, matches, minutes, delayMinutes } = data;
  const today = isTournamentDay({ starts_at: new Date(startsAt), ends_at: new Date(endsAt) });
  const playing = matches.some((m) => m.live);
  // Rápido mientras se juega; lento el resto del tiempo, para no gastar datos del celular.
  const seconds = playing ? 3 : today ? 6 : 30;

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      clearTimeout(timer);
      if (document.visibilityState === "visible") {
        try {
          const next = await api<LiveSnapshot>(`/api/t/${slug}/vivo`);
          if (!alive) return;
          setData((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
          setOffline(false);
        } catch {
          if (!alive) return;
          setOffline(true);
        }
      }
      clearTimeout(timer);
      timer = setTimeout(tick, seconds * 1000);
    }
    timer = setTimeout(tick, seconds * 1000);
    // Al volver a la página se actualiza al instante.
    const onVisible = () => document.visibilityState === "visible" && void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [slug, seconds]);

  const base = new Date(new Date(startsAt).getTime() + delayMinutes * 60_000);
  const times = matches.map((_, i) => formatTime(matchStart(base, i, minutes, breakMinutes)));

  return (
    <>
      <GoalCelebration teams={teams} matches={matches} />
      {offline && (
        <p role="status" className="rounded-2xl bg-warn-soft px-4 py-3 text-center text-sm font-semibold text-warn">
          Sin conexión. Seguimos intentando actualizar el marcador…
        </p>
      )}
      <Podium tournament={name} teams={teams} matches={matches} />
      {(today || playing) && <LiveBoard teams={teams} matches={matches} startsAt={startsAt} minutes={minutes} breakMinutes={breakMinutes} delayMinutes={delayMinutes} />}
      {children}
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className="min-w-0 space-y-3">
          <h2 className="text-xl font-bold">Tabla de posiciones</h2>
          <StandingsTable teams={teams} matches={matches} />
        </section>
        <section className="min-w-0 space-y-3">
          <h2 className="text-xl font-bold">Partidos</h2>
          <Fixture matches={matches} teams={teams} times={times} minutes={minutes} showLegs={showLegs} />
        </section>
      </div>
    </>
  );
}
