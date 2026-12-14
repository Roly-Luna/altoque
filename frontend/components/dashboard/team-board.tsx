"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/feedback";
import { RegistrationBadge } from "@/components/ui/badge";
import { TeamSwatch } from "@/components/events/event-results";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api-client";
import { positionLabel } from "@shared/labels";

export interface BoardTeam {
  id: string;
  name: string;
  color: string;
  capacity: number;
  players: { participantId: string; name: string; position: string | null; status: string }[];
}
export interface BoardPlayer {
  id: string;
  name: string;
  position: string | null;
  status: string;
}

const COLORS = ["#166534", "#1d4ed8", "#b91c1c", "#ca8a04", "#7c3aed", "#0f766e", "#c2410c", "#334155", "#be185d", "#0e7490"];

function TeamDialog({ open, onClose, eventId, team, defaultCapacity }: { open: boolean; onClose: () => void; eventId: string; team?: BoardTeam; defaultCapacity: number }) {
  const [name, setName] = useState(team?.name ?? "");
  const [color, setColor] = useState(team?.color ?? COLORS[0]!);
  const [capacity, setCapacity] = useState(team?.capacity ?? defaultCapacity);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useAction(
    () =>
      team
        ? api(`/api/organizer/teams/${team.id}`, { method: "PATCH", json: { name, color, capacity } })
        : api(`/api/organizer/events/${eventId}/teams`, { json: { name, color, capacity } }),
    { success: team ? "Equipo actualizado." : "Equipo creado.", onSuccess: onClose, onError: (e) => setErrors(e.fields ?? {}) },
  );
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="sm"
      title={team ? "Editar equipo" : "Nuevo equipo"}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Volver</Button>
          <Button loading={save.pending} onClick={() => save.run()}>{team ? "Guardar" : "Crear equipo"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Nombre" htmlFor="team-name" error={errors.name}>
          <Input id="team-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Color</legend>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Color ${c}`}
                aria-pressed={color === c}
                className={`size-8 rounded-full ring-offset-2 ring-offset-background ${color === c ? "ring-2 ring-foreground" : "ring-1 ring-border"}`}
                style={{ backgroundColor: c }}
              />
            ))}
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Otro color" className="size-8 cursor-pointer rounded-full border border-border bg-transparent" />
          </div>
        </fieldset>
        <Field label="Capacidad (jugadores)" htmlFor="team-capacity" error={errors.capacity}>
          <Input id="team-capacity" type="number" min={1} max={30} value={capacity} onChange={(e) => setCapacity(Number(e.target.value) || 1)} />
        </Field>
      </div>
    </Dialog>
  );
}

export function TeamBoard({ eventId, teams, unassigned, editable, defaultCapacity, configuredTeams }: { eventId: string; teams: BoardTeam[]; unassigned: BoardPlayer[]; editable: boolean; defaultCapacity: number; configuredTeams: number }) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<BoardTeam | null>(null);
  const [deleting, setDeleting] = useState<BoardTeam | null>(null);

  const assign = useAction((participantId: string, teamId: string | null) => api(`/api/organizer/participants/${participantId}/team`, { method: "PUT", json: { teamId } }), {
    success: "Equipo actualizado.",
  });
  const generate = useAction(() => api<{ created: number }>(`/api/organizer/events/${eventId}/teams/generate`, { method: "POST" }), {
    success: (r) => (r.created > 0 ? `Se crearon ${r.created} equipos.` : "Ya tienes los equipos configurados."),
  });
  const remove = useAction((id: string) => api(`/api/organizer/teams/${id}`, { method: "DELETE" }), {
    success: "Equipo eliminado.",
    onSuccess: () => setDeleting(null),
  });

  const Mover = ({ participantId, current, name }: { participantId: string; current: string | null; name: string }) => (
    <Select
      aria-label={`Equipo de ${name}`}
      className="h-8 w-36 text-xs"
      value={current ?? ""}
      disabled={!editable || assign.pending}
      onChange={(e) => assign.run(participantId, e.target.value || null)}
    >
      <option value="">Sin equipo</option>
      {teams.map((t) => (
        <option key={t.id} value={t.id} disabled={t.id !== current && t.players.length >= t.capacity}>
          {t.name} ({t.players.length}/{t.capacity})
        </option>
      ))}
    </Select>
  );

  return (
    <div className="space-y-6">
      {editable && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setCreating(true)} icon={<Plus className="size-4" />}>Nuevo equipo</Button>
          {teams.length < Math.max(configuredTeams, 2) && (
            <Button variant="outline" onClick={() => generate.run()} loading={generate.pending} icon={<Wand2 className="size-4" />}>
              Crear {Math.max(configuredTeams, 2) - teams.length} equipo(s) según la configuración
            </Button>
          )}
        </div>
      )}

      {teams.length === 0 ? (
        <EmptyState title="Aún no hay equipos" description="Crea los equipos y asigna a los jugadores inscritos." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {teams.map((t) => (
            <section key={t.id} className="rounded-lg border border-border" aria-label={`Equipo ${t.name}`}>
              <header className="flex items-center gap-2 border-b border-border px-4 py-3">
                <TeamSwatch color={t.color} className="size-3" />
                <h3 className="flex-1 truncate font-medium">{t.name}</h3>
                <span className={`tabular text-xs ${t.players.length >= t.capacity ? "font-medium text-warning" : "text-muted-foreground"}`}>{t.players.length}/{t.capacity}</span>
                {editable && (
                  <>
                    <Button size="icon" variant="ghost" className="size-8" onClick={() => setEditing(t)} aria-label={`Editar ${t.name}`}><Pencil className="size-4" /></Button>
                    <Button size="icon" variant="ghost" className="size-8 text-danger" onClick={() => setDeleting(t)} aria-label={`Eliminar ${t.name}`}><Trash2 className="size-4" /></Button>
                  </>
                )}
              </header>
              {t.players.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-muted-foreground">Sin jugadores</p>
              ) : (
                <ul className="divide-y divide-border">
                  {t.players.map((p) => (
                    <li key={p.participantId} className="flex items-center gap-2 px-4 py-2 text-sm">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{p.name}</span>
                        <span className="text-xs text-muted-foreground">{p.position ? positionLabel[p.position as keyof typeof positionLabel] : "—"}</span>
                      </span>
                      <Mover participantId={p.participantId} current={t.id} name={p.name} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}

      <section className="space-y-3" aria-label="Jugadores sin equipo">
        <h2 className="text-base font-semibold">Sin equipo <span className="tabular text-sm font-normal text-muted-foreground">({unassigned.length})</span></h2>
        {unassigned.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todos los inscritos activos tienen equipo.</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {unassigned.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{p.name}</span>
                  <span className="text-xs text-muted-foreground">{p.position ? positionLabel[p.position as keyof typeof positionLabel] : "Posición sin indicar"}</span>
                </span>
                <RegistrationBadge status={p.status} />
                {teams.length > 0 && <Mover participantId={p.id} current={null} name={p.name} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      {creating && <TeamDialog open onClose={() => setCreating(false)} eventId={eventId} defaultCapacity={defaultCapacity} />}
      {editing && <TeamDialog open onClose={() => setEditing(null)} eventId={eventId} team={editing} defaultCapacity={defaultCapacity} />}
      {deleting && (
        <ConfirmDialog
          open
          onClose={() => setDeleting(null)}
          onConfirm={() => remove.run(deleting.id)}
          loading={remove.pending}
          tone="danger"
          title={`¿Eliminar ${deleting.name}?`}
          description="Sus jugadores quedarán sin equipo. No se puede eliminar un equipo con partidos registrados."
          confirmLabel="Eliminar equipo"
        />
      )}
    </div>
  );
}
