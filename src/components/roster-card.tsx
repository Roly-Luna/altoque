"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Copy, MessageCircle, Plus, Shield, Shuffle, Trash2, UserPlus, Users } from "lucide-react";
import { api } from "@/lib/api";
import { lineupText, teamLabel, whatsappLink, type RosterEntry } from "@/lib/share-text";
import { drawTeams } from "@/lib/teams";
import { KeeperToggle } from "./checkout-form";
import { ConfirmDialog, Dialog } from "./dialog";
import { toast } from "./toast";
import { Alert, Button, Input, buttonClasses, cn } from "./ui";
import { CopyLinkButton } from "./copy-link-button";

export interface RosterPlayer extends RosterEntry {
  /** Pago al que pertenece y su posición en él (0 = quien pagó). */
  regId: string;
  index: number;
  /** Lo agregó quien organiza: se puede quitar. */
  manual: boolean;
  /** Arqueros actuales de ese pago (para cambiarlos). */
  keepers: number[];
}

interface Team {
  position: number;
  name: string | null;
  full_paid: boolean;
}

/** Lista de jugadores del partido (solo quien organiza): arqueros, jugadores a mano, sorteo y envío al grupo. */
export function RosterCard({
  eventId,
  eventName,
  players,
  teams,
  capacity,
  reserved,
  text,
  editable,
}: {
  eventId: string;
  eventName: string;
  players: RosterPlayer[];
  teams: Team[];
  capacity: number;
  reserved: number;
  text: string;
  editable: boolean;
}) {
  const router = useRouter();
  const open = Math.max(0, capacity - reserved);
  const paid = players.filter((e) => e.paid).length;
  const free = Math.max(0, open - players.length);
  const blanks = open <= 30 ? free : 0;
  const labeled = teams.map((t, i) => ({ ...t, label: teamLabel(t, i) }));
  const rivals = labeled.filter((t) => t.full_paid);
  const openTeams = labeled.filter((t) => !t.full_paid);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<RosterPlayer | null>(null);
  const [drawn, setDrawn] = useState<RosterEntry[][] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggleKeeper(p: RosterPlayer) {
    const key = `${p.regId}:${p.index}`;
    setBusy(key);
    setError(null);
    try {
      const keepers = p.keeper ? p.keepers.filter((k) => k !== p.index) : [...p.keepers, p.index];
      await api(`/api/panel/registrations/${p.regId}`, { method: "PATCH", json: { keepers } });
      toast(p.keeper ? `${p.name.split(" ")[0]} ya no es arquero` : `${p.name.split(" ")[0]} es arquero 🧤`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(null);
    }
  }

  const lineup = drawn && openTeams.map((t, i) => ({ label: t.label, players: drawn[i] ?? [] }));
  const lineupMessage = lineup ? lineupText(eventName, lineup) : "";

  return (
    <section className="surface space-y-4 p-5 sm:p-6" aria-labelledby="roster-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="roster-title" className="flex items-center gap-2 text-xl font-bold">
            <Users className="size-5" aria-hidden /> Lista de jugadores
          </h2>
          <p className="text-[15px] text-muted-fg">
            {paid} {paid === 1 ? "pagó" : "pagaron"}
            {players.length > paid && ` · ${players.length - paid} por confirmar`} · {free} {free === 1 ? "cupo libre" : "cupos libres"}
          </p>
        </div>
        <p className="font-display text-2xl font-extrabold tabular">
          {players.length}/{open}
        </p>
      </div>

      {error && <Alert tone="bad">{error}</Alert>}

      <ol className="grid gap-1.5 sm:grid-cols-2">
        {players.map((p, i) => (
          <li key={`${p.regId}:${p.index}`} className={cn("flex min-h-11 min-w-0 items-center gap-1.5 rounded-xl py-1 pl-3 pr-1 text-[15px]", p.paid ? "bg-primary-soft" : "bg-warn-soft")}>
            <span className="w-6 shrink-0 text-right font-bold tabular text-muted-fg">{i + 1}.</span>
            <span className="min-w-0 flex-1 truncate font-semibold">
              {p.name}
              {p.by && <span className="font-normal text-muted-fg"> · inv. {p.by}</span>}
              {p.manual && <span className="font-normal text-muted-fg"> · a mano</span>}
            </span>
            {editable ? (
              <button
                type="button"
                role="switch"
                aria-checked={!!p.keeper}
                aria-label={`${p.name} es arquero`}
                title={p.keeper ? "Arquero (toca para quitar)" : "Marcar como arquero"}
                disabled={busy === `${p.regId}:${p.index}`}
                onClick={() => toggleKeeper(p)}
                className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-lg transition hover:bg-card", !p.keeper && "opacity-35 grayscale hover:opacity-80")}
              >
                🧤
              </button>
            ) : (
              p.keeper && <span aria-label="Arquero">🧤</span>
            )}
            {p.paid ? <CheckCircle2 className="size-4.5 shrink-0 text-ok" aria-label="Pagó" /> : <Clock className="size-4.5 shrink-0 text-warn" aria-label="Por confirmar" />}
            {editable && p.manual && (
              <button
                type="button"
                onClick={() => setRemoving(p)}
                aria-label={`Quitar a ${p.name}`}
                title="Quitar"
                className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-fg transition hover:bg-card hover:text-bad"
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            )}
          </li>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <li key={`free-${i}`} className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-[15px] text-muted-fg">
            <span className="w-6 shrink-0 text-right font-bold tabular">{players.length + i + 1}.</span> Libre
          </li>
        ))}
      </ol>

      {rivals.map((t) => (
        <div key={t.position} className="flex items-center gap-3 rounded-2xl bg-violet-soft px-4 py-3 text-violet">
          <span className="font-display text-xl font-extrabold" aria-hidden>
            🆚
          </span>
          <Shield className="size-5 shrink-0" aria-hidden />
          <p className="min-w-0">
            <span className="block truncate font-display text-lg font-extrabold uppercase">{t.label}</span>
            <span className="text-sm font-semibold">Pagó completo · {Math.floor(capacity / Math.max(teams.length, 1))} cupos reservados</span>
          </p>
        </div>
      ))}

      <div className="flex flex-wrap gap-2">
        {editable && free > 0 && (
          <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
            <UserPlus className="size-4" aria-hidden /> Agregar jugador
          </Button>
        )}
        <a href={whatsappLink(text)} target="_blank" rel="noreferrer" className={buttonClasses("primary", "sm", "bg-[#0b5d3b] text-white hover:bg-[#0e7049]")}>
          <MessageCircle className="size-4" aria-hidden /> Enviar lista por WhatsApp
        </a>
        <CopyLinkButton url={text} label="Copiar lista" icon={Copy} />
        {openTeams.length >= 2 && players.length >= openTeams.length && (
          <Button size="sm" variant="outline" onClick={() => setDrawn(drawTeams(players, openTeams.length))}>
            <Shuffle className="size-4" aria-hidden /> Sortear equipos
          </Button>
        )}
      </div>
      {editable && <p className="text-sm text-muted-fg">Toca 🧤 para marcar o quitar al arquero. «Agregar jugador» es para quien te pagó directo (efectivo o por fuera).</p>}

      {lineup && (
        <div className="space-y-3 rounded-2xl border-2 border-dashed border-primary/40 p-4">
          <p className="flex flex-wrap items-center gap-2 font-bold">
            <Shuffle className="size-4" aria-hidden /> Equipos sorteados
            <span className="text-sm font-normal text-muted-fg">(un arquero por equipo si hay)</span>
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {lineup.map((t) => (
              <div key={t.label} className="rounded-xl bg-muted p-3">
                <p className="mb-1.5 font-display font-extrabold uppercase">{t.label}</p>
                <ol className="space-y-0.5 text-[15px]">
                  {t.players.map((p, i) => (
                    <li key={i}>
                      {i + 1}. {p.name} {p.keeper && "🧤"}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setDrawn(drawTeams(players, openTeams.length))}>
              <Shuffle className="size-4" aria-hidden /> Volver a sortear
            </Button>
            <a href={whatsappLink(lineupMessage)} target="_blank" rel="noreferrer" className={buttonClasses("primary", "sm", "bg-[#0b5d3b] text-white hover:bg-[#0e7049]")}>
              <MessageCircle className="size-4" aria-hidden /> Enviar equipos
            </a>
            <CopyLinkButton url={lineupMessage} label="Copiar equipos" icon={Copy} />
          </div>
        </div>
      )}

      {adding && <AddPlayersDialog eventId={eventId} free={free} onClose={() => setAdding(false)} />}
      {removing && (
        <ConfirmDialog
          steps={[{ title: `¿Quitar a ${removing.name}?`, body: "Su cupo queda libre otra vez.", confirm: "Quitar" }]}
          danger
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await api(`/api/panel/registrations/${removing.regId}`, { method: "DELETE" });
            setRemoving(null);
            toast("Jugador quitado");
            router.refresh();
          }}
        />
      )}
    </section>
  );
}

/** Agrega uno o varios jugadores que le pagaron directo a quien organiza. */
function AddPlayersDialog({ eventId, free, onClose }: { eventId: string; free: number; onClose: () => void }) {
  const router = useRouter();
  const [rows, setRows] = useState([{ name: "", keeper: false }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const filled = rows.filter((r) => r.name.trim());
  const update = (i: number, patch: Partial<(typeof rows)[number]>) => setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!filled.length) return setError("Escribe al menos un nombre.");
    setBusy(true);
    setError(null);
    try {
      await api(`/api/panel/events/${eventId}/jugadores`, { json: { players: filled.map((r) => ({ name: r.name.trim(), keeper: r.keeper })) } });
      toast(filled.length === 1 ? `${filled[0]!.name.trim().split(" ")[0]} agregado` : `${filled.length} jugadores agregados`);
      onClose();
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo agregar.");
      setBusy(false);
    }
  }

  return (
    <Dialog title="Agregar jugador" onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <p className="text-sm text-muted-fg">
          Para quien te pagó directo (efectivo o por fuera). Entra a la lista como pagado. Quedan {free} {free === 1 ? "cupo" : "cupos"}.
        </p>
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input aria-label={`Nombre del jugador ${i + 1}`} placeholder="Nombre" maxLength={80} value={r.name} onChange={(e) => update(i, { name: e.target.value })} />
            <KeeperToggle compact checked={r.keeper} onChange={() => update(i, { keeper: !r.keeper })} label={`Jugador ${i + 1} es arquero`} />
          </div>
        ))}
        {rows.length < Math.min(free, 30) && (
          <Button variant="ghost" size="sm" onClick={() => setRows((r) => [...r, { name: "", keeper: false }])}>
            <Plus className="size-4" aria-hidden /> Otro jugador
          </Button>
        )}
        {error && <Alert tone="bad">{error}</Alert>}
        <Button type="submit" className="w-full" loading={busy} disabled={!filled.length}>
          {filled.length > 1 ? `Agregar ${filled.length} jugadores` : "Agregar a la lista"}
        </Button>
      </form>
    </Dialog>
  );
}
