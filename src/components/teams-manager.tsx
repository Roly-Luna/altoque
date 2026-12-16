"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ImageUp, Pencil, Plus } from "lucide-react";
import type { TeamRow } from "@/server/tournaments";
import { api, ApiError } from "@/lib/api";
import { compressToFit } from "@/lib/receipt-image";
import { ConfirmDialog, Dialog } from "./dialog";
import { TeamBadge } from "./team-badge";
import { Alert, Button, Field, Input } from "./ui";

/** Equipos del torneo: agregar, renombrar, logo opcional y quitar. */
export function TeamsManager({ tournamentId, teams, hasResults }: { tournamentId: string; teams: TeamRow[]; hasResults: boolean }) {
  const [editing, setEditing] = useState<TeamRow | "new" | null>(null);
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Equipos ({teams.length})</h2>
        <Button variant="outline" size="sm" onClick={() => setEditing("new")} disabled={hasResults}>
          <Plus className="size-4" aria-hidden /> Agregar
        </Button>
      </div>
      {hasResults && <p className="text-sm text-muted-fg">Con resultados anotados puedes cambiar nombres y logos, pero no agregar ni quitar equipos.</p>}
      <ul className="grid gap-2 sm:grid-cols-2">
        {teams.map((team) => (
          <li key={team.id}>
            <button type="button" onClick={() => setEditing(team)} className="flex w-full items-center gap-3 rounded-xl border p-3 text-left hover:bg-muted">
              <TeamBadge team={team} className="size-9" />
              <span className="min-w-0 flex-1 truncate font-medium">{team.name}</span>
              <Pencil className="size-4 text-muted-fg" aria-label="Editar" />
            </button>
          </li>
        ))}
      </ul>
      {editing && (
        <TeamDialog
          tournamentId={tournamentId}
          team={editing === "new" ? null : editing}
          canRemove={!hasResults && teams.length > 2}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function TeamDialog({ tournamentId, team, canRemove, onClose }: { tournamentId: string; team: TeamRow | null; canRemove: boolean; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(team?.name ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function done() {
    onClose();
    router.refresh();
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("name", name);
      if (file) form.set("logo", await compressToFit(file, 60_000, 256), "logo.jpg");
      else if (removeLogo) form.set("removeLogo", "true");
      if (team) await api(`/api/panel/teams/${team.id}`, { method: "PATCH", form });
      else await api(`/api/panel/tournaments/${tournamentId}/teams`, { form });
      done();
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : "No se pudo guardar.");
      setSaving(false);
    }
  }

  if (removing && team) {
    return (
      <ConfirmDialog
        danger
        onClose={onClose}
        steps={[
          { title: "¿Quitar el equipo?", body: `«${team.name}» saldrá del torneo y se rearmará el calendario de partidos.`, confirm: "Sí, quiero quitarlo" },
          { title: "¿Confirmas?", body: `¿Quitar a «${team.name}» definitivamente?`, confirm: "Quitar equipo" },
        ]}
        onConfirm={async () => {
          await api(`/api/panel/teams/${team.id}`, { method: "DELETE" });
          done();
        }}
      />
    );
  }

  return (
    <Dialog title={team ? "Editar equipo" : "Agregar equipo"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Nombre" htmlFor="team-name">
          <Input id="team-name" maxLength={40} required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {team?.logo_v && !file && !removeLogo && <TeamBadge team={team} className="size-12" />}
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-border-strong px-3 font-semibold hover:bg-muted">
            <ImageUp className="size-4" aria-hidden />
            <span className="max-w-40 truncate">{file ? file.name : "Logo (opcional)"}</span>
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          {team?.logo_v && !file && !removeLogo && (
            <button type="button" className="underline" onClick={() => setRemoveLogo(true)}>
              Quitar logo
            </button>
          )}
        </div>
        {error && <Alert tone="bad">{error}</Alert>}
        <Button type="submit" className="w-full" loading={saving}>
          Guardar
        </Button>
        {team && canRemove && (
          <Button variant="danger" className="w-full" onClick={() => setRemoving(true)} disabled={saving}>
            Quitar del torneo
          </Button>
        )}
      </form>
    </Dialog>
  );
}
