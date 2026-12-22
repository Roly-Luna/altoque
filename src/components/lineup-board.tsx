"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, MessageCircle, Shuffle } from "lucide-react";
import { api } from "@/lib/api";
import { lineupText, whatsappLink } from "@/lib/share-text";
import { drawTeams } from "@/lib/teams";
import { CopyLinkButton } from "./copy-link-button";
import { Rich } from "./rich";
import type { RosterPlayer } from "./roster-card";
import { TeamBadge, type BadgeTeam } from "./team-badge";
import { Alert, Button, buttonClasses, cn } from "./ui";

type LineupTeam = BadgeTeam & { label: string };
const keyOf = (p: RosterPlayer) => `${p.regId}:${p.index}`;

/** Equipos armados: se sortean, o se mueve a cada jugador tocándolo (celular) o arrastrándolo (computadora). Se guarda solo. */
export function LineupBoard({ eventId, eventName, players, teams }: { eventId: string; eventName: string; players: RosterPlayer[]; teams: LineupTeam[] }) {
  const router = useRouter();
  // Lo que acaba de cambiar se ve al instante; al volver del servidor manda lo guardado.
  const [draft, setDraft] = useState<Record<string, number> | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = new Set(teams.map((t) => t.position));
  const teamOf = (p: RosterPlayer) => {
    const position = draft?.[keyOf(p)] ?? p.team;
    return valid.has(position) ? position : 0;
  };
  const inTeam = (position: number) => players.filter((p) => teamOf(p) === position);
  const waiting = inTeam(0);
  const picked = players.find((p) => keyOf(p) === selected);

  async function save(next: Record<string, number>, drawn = false) {
    const before = draft;
    setDraft(next);
    setSelected(null);
    setOver(null);
    setBusy(true);
    setError(null);
    const lineup = new Map<string, number[]>();
    for (const p of players) {
      const slots = lineup.get(p.regId) ?? [];
      slots[p.index] = next[keyOf(p)] ?? 0;
      lineup.set(p.regId, slots);
    }
    try {
      await api(`/api/panel/events/${eventId}/equipos`, { method: "PATCH", json: { lineup: [...lineup].map(([id, slots]) => ({ id, teams: slots })), drawn } });
      router.refresh();
    } catch (e) {
      setDraft(before);
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }

  const current = () => Object.fromEntries(players.map((p) => [keyOf(p), teamOf(p)]));
  const move = (key: string, position: number) => save({ ...current(), [key]: position });
  function draw() {
    // Quien falta pagar no entra al sorteo: queda «Sin equipo» y se le puede poner a mano.
    const drawn = drawTeams(
      players.filter((p) => !p.unpaid),
      teams.length,
    );
    void save(Object.fromEntries(drawn.flatMap((list, i) => list.map((p) => [keyOf(p), teams[i]!.position]))), true);
  }

  const column = (position: number, title: React.ReactNode, list: RosterPlayer[]) => {
    const canDrop = !!picked && teamOf(picked) !== position;
    return (
      <div
        key={position}
        onDragOver={(e) => (e.preventDefault(), setOver(position))}
        onDragLeave={() => setOver(null)}
        onDrop={(e) => {
          e.preventDefault();
          const key = e.dataTransfer.getData("text/plain");
          if (players.some((p) => keyOf(p) === key)) void move(key, position);
        }}
        className={cn("rounded-2xl border-2 bg-card p-3 transition", over === position || canDrop ? "border-dashed border-primary bg-primary-soft" : "border-border")}
      >
        <div className="mb-2 flex items-center gap-2 font-display text-lg font-extrabold">{title}</div>
        <ol className="space-y-1.5">
          {list.map((p, i) => {
            const key = keyOf(p);
            return (
              <li key={key}>
                <button
                  type="button"
                  draggable={!busy}
                  disabled={busy}
                  aria-pressed={selected === key}
                  onDragStart={(e) => (e.dataTransfer.setData("text/plain", key), setSelected(null))}
                  onClick={() => setSelected((s) => (s === key ? null : key))}
                  className={cn(
                    "flex min-h-11 w-full animate-pop items-center gap-2 rounded-xl px-3 py-2 text-left text-[15px] font-semibold transition disabled:opacity-60",
                    selected === key ? "bg-primary text-primary-fg shadow-lift" : "bg-muted hover:bg-primary-soft",
                  )}
                >
                  <span className="w-5 shrink-0 text-right tabular opacity-70">{i + 1}.</span>
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  {p.unpaid && <span className="shrink-0 text-xs font-bold opacity-80">Falta pagar</span>}
                  {p.keeper && <span aria-label="Arquero">🧤</span>}
                </button>
              </li>
            );
          })}
        </ol>
        {list.length === 0 && !canDrop && <p className="py-2 text-center text-sm text-muted-fg">Sin jugadores</p>}
        {canDrop && (
          <Button size="sm" className="mt-2 h-11 w-full whitespace-normal" onClick={() => move(selected!, position)}>
            Poner aquí a {picked.name.split(" ")[0]}
          </Button>
        )}
      </div>
    );
  };

  const message = lineupText(eventName, teams.map((t) => ({ label: t.label, players: inTeam(t.position) })));
  return (
    <div className="space-y-3 rounded-3xl bg-muted/60 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-lg font-bold">🔀 Equipos</h3>
        <Button size="sm" loading={busy} onClick={draw} disabled={players.filter((p) => !p.unpaid).length < teams.length}>
          <Shuffle className="size-4" aria-hidden /> {waiting.length === players.length ? "Sortear" : "Volver a sortear"}
        </Button>
      </div>
      <p className="text-sm text-muted-fg">
        <Rich text="**Toca a un jugador** y elige su equipo. En computadora también puedes arrastrarlo. El sorteo pone **un arquero 🧤 por equipo**, si hay." />
      </p>
      {error && <Alert tone="bad">{error}</Alert>}
      {waiting.length > 0 && column(0, "Sin equipo", waiting)}
      <div className="grid gap-3 sm:grid-cols-2">
        {teams.map((t) =>
          column(
            t.position,
            <>
              <TeamBadge team={t} className="size-8" />
              <span className="min-w-0 flex-1 truncate">{t.label}</span>
              <span className="text-base text-muted-fg tabular">{inTeam(t.position).length}</span>
            </>,
            inTeam(t.position),
          ),
        )}
      </div>
      {waiting.length < players.length && (
        <div className="flex flex-wrap gap-2">
          <a data-track="compartir" href={whatsappLink(message)} target="_blank" rel="noreferrer" className={buttonClasses("primary", "sm", "bg-[#0b5d3b] text-white hover:bg-[#0e7049]")}>
            <MessageCircle className="size-4" aria-hidden /> Enviar equipos
          </a>
          <CopyLinkButton url={message} label="Copiar equipos" icon={Copy} />
        </div>
      )}
    </div>
  );
}
