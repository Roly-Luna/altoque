"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CalendarClock, ChevronRight, LayoutGrid, List, Sparkles } from "lucide-react";
import { formatShortDay, formatTimeRange } from "@/lib/format";
import { DateTile } from "./event-row";
import { Progress, cn } from "./ui";

export interface TournamentCard {
  id: string;
  name: string;
  venue: string;
  startsAt: string;
  endsAt: string;
  createdAt: string;
  teams: number;
  matches: number;
  played: number;
}

const KEY = "altoque-torneos-vista";
const EVENT = "altoque:torneos-vista";
type View = "cards" | "list";
const subscribe = (fn: () => void) => {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
};
const readView = (): View => {
  try {
    return localStorage.getItem(KEY) === "list" ? "list" : "cards";
  } catch {
    return "cards"; // navegación privada
  }
};

/** Torneos próximos: en tarjetas o en lista, por fecha o los creados más recientes. Recuerda la vista elegida. */
export function TournamentsBrowser({ items }: { items: TournamentCard[] }) {
  const view = useSyncExternalStore(subscribe, readView, () => "cards" as View);
  const [recent, setRecent] = useState(false);
  const shown = recent ? [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : items;
  const choose = (next: View) => {
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* navegación privada: solo no se recuerda */
    }
    window.dispatchEvent(new Event(EVENT));
  };
  const tab = (on: boolean) => cn("inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold transition", on ? "bg-card text-fg shadow-card" : "text-muted-fg hover:text-fg");

  return (
    <div className="space-y-4">
      {items.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Orden" className="flex rounded-full bg-muted p-1">
            <button type="button" aria-pressed={!recent} onClick={() => setRecent(false)} className={tab(!recent)}>
              <CalendarClock className="size-4" aria-hidden /> Por fecha
            </button>
            <button type="button" aria-pressed={recent} onClick={() => setRecent(true)} className={tab(recent)}>
              <Sparkles className="size-4" aria-hidden /> Recientes
            </button>
          </div>
          <div role="group" aria-label="Vista" className="flex rounded-full bg-muted p-1">
            <button type="button" aria-pressed={view === "cards"} aria-label="Ver en tarjetas" title="Tarjetas" onClick={() => choose("cards")} className={tab(view === "cards")}>
              <LayoutGrid className="size-4" aria-hidden />
            </button>
            <button type="button" aria-pressed={view === "list"} aria-label="Ver en lista" title="Lista" onClick={() => choose("list")} className={tab(view === "list")}>
              <List className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      )}
      {/* La key reinicia la animación de entrada al cambiar de vista u orden. */}
      <ul key={`${view}:${recent}`} className={cn("stagger", view === "cards" ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3" : "space-y-2")}>
        {shown.map((t) => (
          <li key={t.id}>{view === "cards" ? <Card t={t} /> : <Row t={t} />}</li>
        ))}
      </ul>
    </div>
  );
}

const Live = ({ t }: { t: TournamentCard }) =>
  t.played > 0 && t.played < t.matches ? <span className="rounded-full bg-bad-soft px-2.5 py-0.5 text-xs font-bold text-bad">En curso</span> : null;

function Card({ t }: { t: TournamentCard }) {
  return (
    <Link href={`/panel/torneos/${t.id}`} className="surface surface-link flex h-full flex-col gap-4 p-4">
      <div className="flex gap-4">
        <DateTile date={new Date(t.startsAt)} />
        <div className="min-w-0 flex-1">
          <p className="font-display truncate text-lg font-bold">{t.name}</p>
          <p className="text-sm text-muted-fg">{formatTimeRange(t.startsAt, t.endsAt)}</p>
          <p className="truncate text-sm text-muted-fg">{t.venue}</p>
        </div>
      </div>
      <div className="mt-auto space-y-2">
        <p className="flex items-center justify-between gap-2 text-sm">
          <span className="font-bold">{t.teams} equipos</span>
          <Live t={t} />
          <span className="text-muted-fg">
            {t.played} de {t.matches} jugados
          </span>
        </p>
        <Progress value={t.played} max={t.matches} label={`${t.played} de ${t.matches} partidos jugados`} />
      </div>
    </Link>
  );
}

function Row({ t }: { t: TournamentCard }) {
  return (
    <Link href={`/panel/torneos/${t.id}`} className="surface surface-link flex items-center gap-3 p-3 pl-4">
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-bold">{t.name}</span>
          <Live t={t} />
        </span>
        <span className="block truncate text-sm text-muted-fg">
          {formatShortDay(t.startsAt)} | {formatTimeRange(t.startsAt, t.endsAt)} | {t.teams} equipos
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-fg" aria-hidden />
    </Link>
  );
}
