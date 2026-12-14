"use client";

import { useState } from "react";
import { CalendarPlus, CheckCheck, Minus, PlayCircle, Plus, RotateCcw, Trash2, Wand2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/feedback";
import { MatchBadge } from "@/components/ui/badge";
import { TeamSwatch } from "@/components/events/event-results";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api-client";
import { formatDateTime, toLimaParts } from "@shared/format";

interface Team { id: string; name: string; color: string }
interface Goal { id: string; teamId: string; minute: number | null; isOwnGoal: boolean; scorerName: string | null }
export interface ManagedMatch {
  id: string;
  round: number;
  field: string | null;
  scheduledAt: Date | string;
  status: string;
  homeScore: number;
  awayScore: number;
  homeTeam: Team;
  awayTeam: Team;
  goals: Goal[];
}
interface Player { id: string; name: string; teamId: string | null }

function MatchDialog({ open, onClose, eventId, teams, defaultDate }: { open: boolean; onClose: () => void; eventId: string; teams: Team[]; defaultDate: Date | string }) {
  const parts = toLimaParts(defaultDate);
  const [form, setForm] = useState({ homeTeamId: teams[0]?.id ?? "", awayTeamId: teams[1]?.id ?? "", date: parts.date, time: parts.time, round: 1, field: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useAction(() => api(`/api/organizer/events/${eventId}/matches`, { json: { ...form, field: form.field || undefined } }), {
    success: "Partido programado.",
    onSuccess: onClose,
    onError: (e) => setErrors(e.fields ?? {}),
  });
  const set = (k: string, v: string | number) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <Dialog open={open} onClose={onClose} title="Programar partido" footer={<><Button variant="outline" onClick={onClose}>Volver</Button><Button loading={save.pending} onClick={() => save.run()}>Programar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Local" htmlFor="home" error={errors.homeTeamId}>
          <Select id="home" value={form.homeTeamId} onChange={(e) => set("homeTeamId", e.target.value)}>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
        </Field>
        <Field label="Visitante" htmlFor="away" error={errors.awayTeamId}>
          <Select id="away" value={form.awayTeamId} onChange={(e) => set("awayTeamId", e.target.value)}>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
        </Field>
        <Field label="Fecha" htmlFor="m-date" error={errors.date}><Input id="m-date" type="date" value={form.date} onChange={(e) => set("date", e.target.value)} /></Field>
        <Field label="Hora" htmlFor="m-time" error={errors.time}><Input id="m-time" type="time" step={300} value={form.time} onChange={(e) => set("time", e.target.value)} /></Field>
        <Field label="Fecha / ronda" htmlFor="m-round"><Input id="m-round" type="number" min={1} max={99} value={form.round} onChange={(e) => set("round", Number(e.target.value) || 1)} /></Field>
        <Field label="Cancha" htmlFor="m-field" optional><Input id="m-field" maxLength={60} value={form.field} onChange={(e) => set("field", e.target.value)} /></Field>
      </div>
    </Dialog>
  );
}

function GoalForm({ match, players, onDone }: { match: ManagedMatch; players: Player[]; onDone: () => void }) {
  const [teamId, setTeamId] = useState(match.homeTeam.id);
  const [scorer, setScorer] = useState("");
  const [minute, setMinute] = useState("");
  const [ownGoal, setOwnGoal] = useState(false);
  const add = useAction(
    () => api(`/api/organizer/matches/${match.id}/goals`, { json: { teamId, scorerParticipantId: scorer || null, minute: minute === "" ? null : Number(minute), isOwnGoal: ownGoal } }),
    { success: "Gol registrado.", onSuccess: () => { setScorer(""); setMinute(""); setOwnGoal(false); onDone(); } },
  );
  // Sugiere primero a los jugadores del equipo que anota (o del rival si es autogol).
  const scoringSide = ownGoal ? (teamId === match.homeTeam.id ? match.awayTeam.id : match.homeTeam.id) : teamId;
  const sorted = [...players].sort((a, b) => Number(b.teamId === scoringSide) - Number(a.teamId === scoringSide));
  return (
    <div className="grid gap-3 rounded-md bg-muted p-3 sm:grid-cols-[1fr_1.3fr_5rem_auto_auto] sm:items-end">
      <Field label="Gol para" htmlFor={`g-team-${match.id}`}>
        <Select id={`g-team-${match.id}`} value={teamId} onChange={(e) => setTeamId(e.target.value)}>
          <option value={match.homeTeam.id}>{match.homeTeam.name}</option>
          <option value={match.awayTeam.id}>{match.awayTeam.name}</option>
        </Select>
      </Field>
      <Field label="Anotó" htmlFor={`g-scorer-${match.id}`} optional>
        <Select id={`g-scorer-${match.id}`} value={scorer} onChange={(e) => setScorer(e.target.value)}>
          <option value="">Sin especificar</option>
          {sorted.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </Field>
      <Field label="Min." htmlFor={`g-min-${match.id}`} optional>
        <Input id={`g-min-${match.id}`} type="number" min={0} max={200} value={minute} onChange={(e) => setMinute(e.target.value)} />
      </Field>
      <label className="flex h-10 items-center gap-2 text-sm">
        <input type="checkbox" checked={ownGoal} onChange={(e) => setOwnGoal(e.target.checked)} className="size-4 accent-[var(--primary)]" /> Autogol
      </label>
      <Button onClick={() => add.run()} loading={add.pending} icon={<Plus className="size-4" />}>Agregar</Button>
    </div>
  );
}

function MatchCard({ match, players, editable, onDelete }: { match: ManagedMatch; players: Player[]; editable: boolean; onDelete: (m: ManagedMatch) => void }) {
  const [open, setOpen] = useState(match.status === "IN_PROGRESS");
  const status = useAction((action: string) => api(`/api/organizer/matches/${match.id}/status`, { json: { action } }), { success: "Partido actualizado." });
  const removeGoal = useAction((id: string) => api(`/api/organizer/goals/${id}`, { method: "DELETE" }), { success: "Gol eliminado." });
  const quickGoal = useAction((teamId: string) => api(`/api/organizer/matches/${match.id}/goals`, { json: { teamId, isOwnGoal: false } }), { success: "Gol registrado." });
  const canScore = editable && ["SCHEDULED", "IN_PROGRESS"].includes(match.status);
  const played = match.status !== "SCHEDULED";

  const side = (team: Team, score: number, align: "left" | "right") => (
    <div className={`flex items-center gap-2 ${align === "right" ? "justify-end text-right" : ""}`}>
      {align === "left" && <TeamSwatch color={team.color} />}
      <span className="truncate font-medium">{team.name}</span>
      {align === "right" && <TeamSwatch color={team.color} />}
      {canScore && (
        <Button size="icon" variant="outline" className="size-7 shrink-0" onClick={() => quickGoal.run(team.id)} disabled={quickGoal.pending} aria-label={`Sumar gol a ${team.name}`}>
          <Plus className="size-3.5" />
        </Button>
      )}
      <span className="sr-only">{score} goles</span>
    </div>
  );

  return (
    <li className="space-y-3 px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Fecha {match.round} · <span className="tabular">{formatDateTime(match.scheduledAt)}</span>{match.field ? ` · ${match.field}` : ""}</span>
        <MatchBadge status={match.status} />
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        {side(match.homeTeam, match.homeScore, "right")}
        <span className={`tabular min-w-20 rounded-md px-3 py-1.5 text-center text-lg font-semibold ${played ? "bg-muted" : "text-muted-foreground"}`} aria-label={`Marcador ${match.homeScore} a ${match.awayScore}`}>
          {match.homeScore} – {match.awayScore}
        </span>
        {side(match.awayTeam, match.awayScore, "left")}
      </div>
      {match.goals.length > 0 && (
        <ul className="flex flex-wrap gap-2 text-xs">
          {match.goals.map((g) => (
            <li key={g.id} className="inline-flex items-center gap-1 rounded-full border border-border py-0.5 pl-2 pr-1">
              <TeamSwatch color={g.teamId === match.homeTeam.id ? match.homeTeam.color : match.awayTeam.color} className="size-2" />
              {g.scorerName ?? "Sin goleador"}{g.isOwnGoal ? " (a.g.)" : ""}{g.minute !== null ? ` ${g.minute}′` : ""}
              {canScore && (
                <button type="button" onClick={() => removeGoal.run(g.id)} className="rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-danger" aria-label="Eliminar gol">
                  <Minus className="size-3" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {editable && (
        <div className="flex flex-wrap gap-2">
          {match.status === "SCHEDULED" && <Button size="sm" variant="secondary" onClick={() => status.run("start")} loading={status.pending} icon={<PlayCircle className="size-4" />}>Iniciar</Button>}
          {canScore && <Button size="sm" variant="outline" onClick={() => setOpen((v) => !v)}>{open ? "Ocultar detalle de gol" : "Gol con goleador"}</Button>}
          {canScore && <Button size="sm" onClick={() => status.run("finish")} loading={status.pending} icon={<CheckCheck className="size-4" />}>Finalizar</Button>}
          {["FINISHED", "CANCELED"].includes(match.status) && <Button size="sm" variant="ghost" onClick={() => status.run("reopen")} loading={status.pending} icon={<RotateCcw className="size-4" />}>Reabrir para corregir</Button>}
          {canScore && <Button size="sm" variant="ghost" onClick={() => status.run("cancel")} icon={<XCircle className="size-4" />}>Suspender</Button>}
          {match.status !== "FINISHED" && <Button size="sm" variant="ghost" className="text-danger" onClick={() => onDelete(match)} icon={<Trash2 className="size-4" />}>Eliminar</Button>}
        </div>
      )}
      {canScore && open && <GoalForm match={match} players={players} onDone={() => undefined} />}
    </li>
  );
}

export function MatchManager({ eventId, teams, matches, players, editable, eventStart }: { eventId: string; teams: Team[]; matches: ManagedMatch[]; players: Player[]; editable: boolean; eventStart: Date | string }) {
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<ManagedMatch | null>(null);
  const generate = useAction(() => api<{ created: number }>(`/api/organizer/events/${eventId}/matches/generate`, { json: { minutesBetween: 30 } }), {
    success: (r) => `Fixture generado: ${r.created} partidos.`,
  });
  const remove = useAction((id: string) => api(`/api/organizer/matches/${id}`, { method: "DELETE" }), { success: "Partido eliminado.", onSuccess: () => setDeleting(null) });

  return (
    <div className="space-y-4">
      {editable && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setCreating(true)} disabled={teams.length < 2} icon={<CalendarPlus className="size-4" />}>Programar partido</Button>
          {matches.length === 0 && teams.length >= 2 && (
            <Button variant="outline" onClick={() => generate.run()} loading={generate.pending} icon={<Wand2 className="size-4" />}>Generar fixture todos contra todos</Button>
          )}
        </div>
      )}
      {teams.length < 2 && <EmptyState title="Necesitas al menos dos equipos" description="Crea los equipos en la pestaña Equipos para programar partidos." />}
      {teams.length >= 2 && matches.length === 0 && <EmptyState title="Aún no hay partidos" description="Programa un partido o genera el fixture automáticamente." />}
      {matches.length > 0 && (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {matches.map((m) => <MatchCard key={m.id} match={m} players={players} editable={editable} onDelete={setDeleting} />)}
        </ul>
      )}
      {creating && <MatchDialog open onClose={() => setCreating(false)} eventId={eventId} teams={teams} defaultDate={eventStart} />}
      {deleting && (
        <ConfirmDialog open onClose={() => setDeleting(null)} onConfirm={() => remove.run(deleting.id)} loading={remove.pending} tone="danger" title="¿Eliminar el partido?" description={`${deleting.homeTeam.name} vs ${deleting.awayTeam.name}. Se eliminarán también sus goles.`} confirmLabel="Eliminar partido" />
      )}
    </div>
  );
}
