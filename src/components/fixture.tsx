"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, CheckCircle2, Clock, Flag, Minus, Play, Plus, Radio } from "lucide-react";
import type { MatchRow, TeamRow } from "@/server/tournaments";
import { api } from "@/lib/api";
import { TeamBadge } from "./team-badge";
import { Alert, Button, cn } from "./ui";

/** Calendario: una tarjeta por partido. Con `editable`, permite anotar resultados y cambiar el orden. */
export function Fixture({ matches, teams, times, minutes, showLegs, editable }: { matches: MatchRow[]; teams: TeamRow[]; times: string[]; minutes: number; showLegs: boolean; editable?: boolean }) {
  const byId = new Map(teams.map((t) => [t.id, t]));
  return (
    <ol className="stagger space-y-3">
      {matches.map((m, i) => (
        // La key incluye el resultado: al guardar, los inputs toman el valor del servidor.
        <MatchItem
          key={`${m.id}:${m.home_goals}:${m.away_goals}:${m.live}`}
          match={m}
          home={byId.get(m.home_team_id)!}
          away={byId.get(m.away_team_id)!}
          number={i + 1}
          time={times[i]!}
          minutes={minutes}
          leg={showLegs ? (m.leg === 1 ? "Ida" : "Vuelta") : null}
          editable={editable}
          first={i === 0}
          last={i === matches.length - 1}
        />
      ))}
    </ol>
  );
}

function MatchItem({ match, home, away, number, time, minutes, leg, editable, first, last }: { match: MatchRow; home: TeamRow; away: TeamRow; number: number; time: string; minutes: number; leg: string | null; editable?: boolean; first: boolean; last: boolean }) {
  const router = useRouter();
  const saved = { home: match.home_goals?.toString() ?? "", away: match.away_goals?.toString() ?? "" };
  const [goals, setGoals] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = goals.home !== saved.home || goals.away !== saved.away;
  const incomplete = (goals.home === "") !== (goals.away === "");

  async function send(body: object) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/panel/matches/${match.id}`, { method: "PATCH", json: body });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }

  const played = match.home_goals !== null && match.away_goals !== null && !match.live;
  const score = (side: "home" | "away", team: TeamRow) =>
    match.live ? (
      <span className="font-display w-10 animate-pop text-center text-3xl font-extrabold tabular text-bad">{match[`${side}_goals`]}</span>
    ) : editable ? (
      <input
        inputMode="numeric"
        maxLength={2}
        aria-label={`Goles de ${team.name}`}
        value={goals[side]}
        onChange={(e) => setGoals((g) => ({ ...g, [side]: e.target.value.replace(/\D/g, "") }))}
        className="size-12 rounded-xl border border-border-strong bg-card text-center text-lg font-bold tabular"
      />
    ) : (
      <span className="font-display w-9 text-center text-2xl font-extrabold tabular">{match[`${side}_goals`] ?? "–"}</span>
    );

  return (
    <li className={cn("surface overflow-hidden", match.live && "border-bad ring-2 ring-bad/25")}>
      <div className={cn("flex items-center justify-between gap-2 border-b px-3 py-2", match.live ? "bg-bad-soft" : played ? "bg-primary-soft" : "bg-muted/70")}>
        <span className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-display font-extrabold">Partido {number}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-0.5 font-bold tabular" title="Hora de inicio">
            <Clock className="size-3.5 text-sky" aria-hidden /> {time}
          </span>
          {leg && <span className={cn("rounded-full px-2.5 py-0.5 font-bold", leg === "Ida" ? "bg-sky-soft text-sky" : "bg-violet-soft text-violet")}>{leg}</span>}
          {match.live ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#b91c1c] px-2.5 py-0.5 font-bold text-white">
              <Radio className="size-3.5 animate-pulse" aria-hidden /> EN VIVO
            </span>
          ) : played ? (
            <span className="inline-flex items-center gap-1 font-bold text-ok">
              <CheckCircle2 className="size-4" aria-hidden /> Terminado
            </span>
          ) : (
            <span className="text-muted-fg">{minutes} minutos</span>
          )}
        </span>
        {editable && !dirty && !match.live && (
          <span className="flex">
            <button type="button" disabled={first || busy} onClick={() => send({ move: "up" })} aria-label="Jugar antes" title="Jugar antes" className="rounded-full p-2 hover:bg-card disabled:opacity-30">
              <ArrowUp className="size-4" aria-hidden />
            </button>
            <button type="button" disabled={last || busy} onClick={() => send({ move: "down" })} aria-label="Jugar después" title="Jugar después" className="rounded-full p-2 hover:bg-card disabled:opacity-30">
              <ArrowDown className="size-4" aria-hidden />
            </button>
          </span>
        )}
      </div>
      <div className="p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <TeamName team={home} winner={played && match.home_goals! > match.away_goals!} />
        <span className="flex items-center gap-1.5">
          {match.home_goals === null && !editable ? (
            <span className="font-display rounded-full bg-muted px-3 py-1 text-lg font-extrabold text-muted-fg">VS</span>
          ) : (
            <>
              {score("home", home)}
              <span className="font-bold text-muted-fg">–</span>
              {score("away", away)}
            </>
          )}
        </span>
        <TeamName team={away} winner={played && match.away_goals! > match.home_goals!} />
      </div>
      {editable && match.live && (
        <div className="mt-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {(["home", "away"] as const).map((side) => (
              <div key={side} className="flex items-center justify-center gap-1.5">
                <Button variant="outline" size="sm" className="size-11 px-0" disabled={busy || match[`${side}_goals`] === 0} onClick={() => send({ goal: side, delta: -1 })} aria-label={`Quitar gol a ${(side === "home" ? home : away).name}`}>
                  <Minus className="size-4" />
                </Button>
                <Button size="sm" className="h-11 flex-1 px-3" disabled={busy} onClick={() => send({ goal: side, delta: 1 })}>
                  <Plus className="size-4" aria-hidden /> Gol
                </Button>
              </div>
            ))}
          </div>
          <Button variant="outline" size="sm" className="w-full" loading={busy} onClick={() => send({ live: "finish" })}>
            <Flag className="size-4" aria-hidden /> Terminar partido
          </Button>
        </div>
      )}
      {editable && !match.live && !dirty && match.home_goals === null && (
        <div className="mt-3 flex justify-center">
          <Button variant="outline" size="sm" loading={busy} onClick={() => send({ live: "start" })}>
            <Play className="size-4" aria-hidden /> Empezar en vivo
          </Button>
        </div>
      )}
      {dirty && (
        <div className="mt-3 flex items-center justify-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setGoals(saved)} disabled={busy}>
            Deshacer
          </Button>
          <Button
            size="sm"
            loading={busy}
            disabled={incomplete}
            onClick={() => send(goals.home === "" ? { homeGoals: null, awayGoals: null } : { homeGoals: Number(goals.home), awayGoals: Number(goals.away) })}
          >
            {goals.home === "" && goals.away === "" ? "Borrar resultado" : incomplete ? "Faltan goles" : "Guardar resultado"}
          </Button>
        </div>
      )}
      {error && (
        <Alert tone="bad" className="mt-2">
          {error}
        </Alert>
      )}
      </div>
    </li>
  );
}

function TeamName({ team, winner }: { team: TeamRow; winner: boolean }) {
  return (
    <span className="flex min-w-0 flex-col items-center gap-1.5 text-center">
      <TeamBadge team={team} className="size-11" />
      <span className={cn("line-clamp-2 w-full break-words leading-tight", winner ? "font-extrabold text-ok" : "font-semibold")}>{team.name}</span>
    </span>
  );
}
