"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowDownUp, LayoutGrid, List, Repeat2 } from "lucide-react";
import { formatShortDay, formatTimeRange } from "@/lib/format";
import { DateTile } from "./event-row";
import { ButtonLink, Progress, Select, cn } from "./ui";

type State = "active" | "done" | "deleted";
type Tone = "ok" | "warn" | "bad" | "muted";

export interface BrowserItem {
  id: string;
  /** Sin link: ya fue eliminado. */
  href: string | null;
  reuse: string | null;
  name: string;
  venue: string;
  startsAt: string;
  endsAt: string;
  state: State;
  tags: { text: string; tone: Tone }[];
  progress: { value: number; max: number; text: string; note: string } | null;
}

const GROUPS: { state: State; label: string }[] = [
  { state: "active", label: "Activos" },
  { state: "done", label: "Finalizados" },
  { state: "deleted", label: "Eliminados" },
];
const TAG: Record<Tone, string> = { ok: "bg-ok-soft text-ok", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", muted: "bg-muted text-muted-fg" };
const PAGE = 6;

const KEY = "altoque-vista";
const EVENT = "altoque:vista";
const subscribe = (fn: () => void) => {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
};
const readList = () => {
  try {
    return localStorage.getItem(KEY) === "list";
  } catch {
    return false; // navegación privada
  }
};

/** Versus o torneos de quien organiza: se filtran por estado y se ordenan por la fecha en que se juegan. */
export function ItemsBrowser({ items, noun }: { items: BrowserItem[]; noun: string }) {
  const list = useSyncExternalStore(subscribe, readList, () => false);
  const [filter, setFilter] = useState<State | "all">("all");
  const [far, setFar] = useState(false);
  const [open, setOpen] = useState<State[]>([]);
  const count = (state: State) => items.filter((i) => i.state === state).length;
  const groups = GROUPS.filter((g) => (filter === "all" ? count(g.state) > 0 : g.state === filter)).map((g) => {
    // Lo más cercano a hoy: de lo que viene, lo que se juega antes; de lo pasado, lo último.
    const nearFirst = items.filter((i) => i.state === g.state).sort((a, b) => a.startsAt.localeCompare(b.startsAt) * (g.state === "active" ? 1 : -1));
    return { ...g, items: far ? nearFirst.reverse() : nearFirst };
  });
  const toggleView = () => {
    try {
      localStorage.setItem(KEY, list ? "cards" : "list");
    } catch {
      /* navegación privada: solo no se recuerda */
    }
    window.dispatchEvent(new Event(EVENT));
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div role="group" aria-label="Filtrar" className="flex flex-wrap gap-2">
          {[{ state: "all" as const, label: "Todos" }, ...GROUPS].map((g) => {
            const on = filter === g.state;
            return (
              <button
                key={g.state}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter(g.state)}
                className={cn("inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-bold transition", on ? "border-primary bg-primary text-primary-fg" : "bg-card text-muted-fg hover:border-primary hover:text-fg")}
              >
                {g.label} <span className="tabular opacity-80">{g.state === "all" ? items.length : count(g.state)}</span>
              </button>
            );
          })}
        </div>
        {items.length > 1 && (
          <div className="flex gap-2">
            <span className="relative min-w-0 flex-1 sm:max-w-72">
              <ArrowDownUp className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-fg" aria-hidden />
              <Select aria-label="Ordenar por fecha" value={far ? "far" : "near"} onChange={(e) => setFar(e.target.value === "far")} className="h-11 pl-10 text-sm font-semibold">
                <option value="near">Fecha más cercana</option>
                <option value="far">Fecha más lejana</option>
              </Select>
            </span>
            <button type="button" onClick={toggleView} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border border-border-strong bg-card px-3.5 text-sm font-bold transition hover:border-primary">
              {list ? <LayoutGrid className="size-4" aria-hidden /> : <List className="size-4" aria-hidden />}
              {list ? "Ver tarjetas" : "Ver lista"}
            </button>
          </div>
        )}
      </div>

      {groups.map((g) => {
        const shown = open.includes(g.state) ? g.items : g.items.slice(0, PAGE);
        return (
          <section key={g.state} className="space-y-3">
            <h2 className="text-xl font-bold">{g.label}</h2>
            {g.items.length === 0 ? (
              <p className="rounded-2xl border border-dashed p-6 text-center text-muted-fg">
                No tienes {noun} {g.label.toLowerCase()}.
              </p>
            ) : (
              // La key reinicia la animación de entrada al cambiar de vista, filtro u orden.
              <ul key={`${list}:${far}:${filter}`} className={cn("stagger", list ? "space-y-2" : "grid gap-3 md:grid-cols-2 xl:grid-cols-3")}>
                {shown.map((i) => (
                  <Item key={i.id} item={i} list={list} />
                ))}
              </ul>
            )}
            {g.items.length > shown.length && (
              <button type="button" onClick={() => setOpen([...open, g.state])} className="h-11 w-full rounded-full border bg-card text-sm font-bold text-primary transition hover:border-primary">
                Ver {g.items.length - shown.length} más
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}

function Item({ item: i, list }: { item: BrowserItem; list: boolean }) {
  const tags = i.tags.length > 0 && (
    <span className="flex flex-wrap gap-1.5">
      {i.tags.map((t) => (
        <span key={t.text} className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", TAG[t.tone])}>
          {t.text}
        </span>
      ))}
    </span>
  );
  const body = list ? (
    <span className="min-w-0 flex-1 space-y-1">
      <span className="block truncate font-bold">{i.name}</span>
      <span className="block truncate text-sm text-muted-fg">
        {formatShortDay(i.startsAt)} | {formatTimeRange(i.startsAt, i.endsAt)}
      </span>
      {tags}
    </span>
  ) : (
    <span className="flex min-w-0 flex-1 flex-col gap-3">
      <span className="flex gap-4">
        <DateTile date={new Date(i.startsAt)} className={i.state === "active" ? undefined : "opacity-70"} />
        <span className="min-w-0 flex-1">
          <span className="font-display block truncate text-lg font-bold">{i.name}</span>
          <span className="block text-sm text-muted-fg">{formatTimeRange(i.startsAt, i.endsAt)}</span>
          <span className="block truncate text-sm text-muted-fg">{i.venue}</span>
        </span>
      </span>
      {i.progress && (
        <span className="block space-y-2">
          <span className="flex items-baseline justify-between gap-2 text-sm">
            <span className="font-bold tabular">{i.progress.text}</span>
            <span className="text-muted-fg">{i.progress.note}</span>
          </span>
          {i.state === "active" && <Progress value={i.progress.value} max={i.progress.max} label={i.progress.text} />}
        </span>
      )}
      {tags}
    </span>
  );
  const warn = i.tags.some((t) => t.tone === "warn");
  return (
    <li className={cn("surface flex min-w-0 gap-3", list ? "items-center p-3 pl-4" : "h-full flex-col p-4", i.href ? "surface-link" : "border-dashed opacity-80 shadow-none", warn && "border-warn")}>
      {i.href ? (
        <Link href={i.href} className="flex min-w-0 flex-1">
          {body}
        </Link>
      ) : (
        body
      )}
      {i.reuse && (
        <ButtonLink href={i.reuse} variant="outline" size="sm" className={list ? "shrink-0" : "self-start"}>
          <Repeat2 className="size-4" aria-hidden /> Reutilizar
        </ButtonLink>
      )}
    </li>
  );
}
