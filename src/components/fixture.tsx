"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Flag, Minus, Play, Plus, Radio } from "lucide-react";
import type { MatchRow, TeamRow } from "@/server/tournaments";
import { api } from "@/lib/api";
import { TeamBadge } from "./team-badge";
import { Alert, Button, cn } from "./ui";

/** Calendario de partidos. Con `editable`, permite anotar resultados y cambiar el orden. */
export function Fixture({ matches, teams, times, showLegs, editable }: { matches: MatchRow[]; teams: TeamRow[]; times: string[]; showLegs: boolean; editable?: boolean }) {
  const byId = new Map(teams.map((t) => [t.id, t]));
  return (
    <ol className="surface divide-y overflow-hidden">
      {matches.map((m, i) => (
        // La key incluye el resultado: al guardar, los inputs toman el valor del servidor.
        <MatchItem
          key={`${m.id}:${m.home_goals}:${m.away_goals}:${m.live}`}
          match={m}
          home={byId.get(m.home_team_id)!}
          away={byId.get(m.away_team_id)!}
          label={`${i + 1} · ${times[i]}${showLegs ? ` · ${m.leg === 1 ? "Ida" : "Vuelta"}` : ""}`}
          editable={editable}
          first={i === 0}
          last={i === matches.length - 1}
        />
      ))}
    </ol>
  );
}

function MatchItem({ match, home, away, label, editable, first, last }: { match: MatchRow; home: TeamRow; away: TeamRow; label: string; editable?: boolean; first: boolean; last: boolean }) {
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
      <span className="font-display w-9 text-center text-2xl font-extrabold tabular text-bad">{match[`${side}_goals`]}</span>
    ) : editable ? (
      <input
        inputMode="numeric"
        maxLength={2}
        aria-label={`Goles de ${team.name}`}
        value={goals[side]}
        onChange={(e) => setGoals((g) => ({ ...g, [side]: e.target.value.replace(/\D/g, "") }))}
        className="size-11 rounded-xl border border-border-strong bg-card text-center text-lg font-bold tabular"
      />
    ) : (
      <span className="font-display w-7 text-center text-xl font-bold tabular">{match[`${side}_goals`] ?? "–"}</span>
    );

  return (
    <li className={cn("px-4 py-4", match.live && "bg-bad-soft/40")}>
      <div className="mb-1.5 flex items-center justify-between text-xs text-muted-fg">
        <span className="flex items-center gap-2 tabular">
          {label}
          {match.live && (
            <span className="inline-flex items-center gap-1 rounded-full bg-bad px-2 py-0.5 font-bold text-white">
              <Radio className="size-3 animate-pulse" aria-hidden /> EN VIVO
            </span>
          )}
        </span>
        {editable && !dirty && !match.live && (
          <span className="flex">
            <button type="button" disabled={first || busy} onClick={() => send({ move: "up" })} aria-label="Jugar antes" title="Jugar antes" className="rounded p-1 hover:bg-muted disabled:opacity-30">
              <ArrowUp className="size-4" aria-hidden />
            </button>
            <button type="button" disabled={last || busy} onClick={() => send({ move: "down" })} aria-label="Jugar después" title="Jugar después" className="rounded p-1 hover:bg-muted disabled:opacity-30">
              <ArrowDown className="size-4" aria-hidden />
            </button>
          </span>
        )}
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
        <span className={cn("flex min-w-0 items-center justify-end gap-2 text-right", played && match.home_goals! > match.away_goals! && "font-bold")}>
          <span className="truncate">{home.name}</span>
          <TeamBadge team={home} />
        </span>
        <span className="flex items-center gap-1">
          {score("home", home)}
          <span className="text-muted-fg">:</span>
          {score("away", away)}
        </span>
        <span className={cn("flex min-w-0 items-center gap-2", played && match.away_goals! > match.home_goals! && "font-bold")}>
          <TeamBadge team={away} />
          <span className="truncate">{away.name}</span>
        </span>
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
    </li>
  );
}
