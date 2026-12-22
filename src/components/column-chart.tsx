"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { change } from "@/lib/insights";
import { formatShortDay, limaDateTime } from "@/lib/format";
import { cn } from "./ui";

interface Point {
  /** Nombre completo, para la lectura: «Lun, 3 dic». */
  label: string;
  /** Texto del eje. */
  tick: string;
  value: number;
}

/** Tope del eje: un número redondo, siempre par para que la mitad también lo sea. */
function niceMax(max: number) {
  if (max <= 2) return 2;
  const power = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 4, 6, 8, 10].find((n) => n * power >= max)! * power;
  return step % 2 ? step + 1 : step;
}

/** Columnas de una sola serie. Con el mouse, el dedo o las flechas se lee cada una; la tabla trae todos los números. */
function Columns({ points, unit, name, ticks }: { points: Point[]; unit: [string, string]; name: string; ticks: number[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...points.map((p) => p.value));
  const top = niceMax(max);
  const best = points.findIndex((p) => p.value === max);
  const shown = points[active ?? best]!;
  const says = (p: Point) => `${p.value.toLocaleString("es-PE")} ${p.value === 1 ? unit[0] : unit[1]}`;

  const point = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setActive(Math.min(points.length - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * points.length))));
  };
  const key = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    setActive(Math.min(points.length - 1, Math.max(0, (active ?? best) + step)));
  };

  if (max === 0) return <NoData text="Todavía no hay datos en estos días. Aparecerán aquí apenas haya movimiento." />;
  return (
    <figure>
      <figcaption className="text-sm text-muted-fg" aria-live="polite">
        {active === null && "El más alto: "}
        {shown.label} · <strong className="text-fg">{says(shown)}</strong>
      </figcaption>
      <div className="mt-3 flex gap-2">
        <div className="relative w-8 shrink-0 text-right text-xs text-muted-fg tabular" aria-hidden>
          <span className="absolute right-0 top-0 -translate-y-1/2">{compact(top)}</span>
          <span className="absolute right-0 top-1/2 -translate-y-1/2">{compact(top / 2)}</span>
          <span className="absolute bottom-0 right-0 translate-y-1/2">0</span>
        </div>
        <div
          role="group"
          tabIndex={0}
          aria-label={`${name}. Usa las flechas para leer cada columna.`}
          onPointerDown={point}
          onPointerMove={point}
          onPointerLeave={() => setActive(null)}
          onKeyDown={key}
          onBlur={() => setActive(null)}
          className="relative flex h-40 min-w-0 flex-1 touch-pan-y border-b border-border-strong"
        >
          <span className="pointer-events-none absolute inset-x-0 top-0 border-t" />
          <span className="pointer-events-none absolute inset-x-0 top-1/2 border-t" />
          {points.map((p, i) => (
            <span key={p.label} className={cn("relative flex h-full min-w-0 flex-1 items-end justify-center px-px", active === i && "bg-muted")}>
              {p.value > 0 && <span className="w-full max-w-6 origin-bottom animate-grow-y rounded-t bg-primary" style={{ height: `${Math.max((p.value / top) * 100, 1.5)}%` }} />}
            </span>
          ))}
        </div>
      </div>
      <div className="relative ml-10 mt-1.5 h-5 text-xs text-muted-fg" aria-hidden>
        {ticks.map((i) => (
          <span
            key={i}
            className={cn("absolute whitespace-nowrap", i === 0 ? "" : i === points.length - 1 ? "-translate-x-full" : "-translate-x-1/2")}
            style={{ left: `${i === 0 ? 0 : i === points.length - 1 ? 100 : ((i + 0.5) / points.length) * 100}%` }}
          >
            {points[i]!.tick}
          </span>
        ))}
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold text-muted-fg hover:text-fg">Ver los números</summary>
        <div className="mt-2 max-h-64 overflow-y-auto rounded-xl border">
          <table className="w-full">
            <caption className="sr-only">{name}</caption>
            <tbody className="divide-y">
              {points.map((p) => (
                <tr key={p.label}>
                  <th scope="row" className="px-3 py-1.5 text-left font-medium">
                    {p.label}
                  </th>
                  <td className="px-3 py-1.5 text-right tabular">{p.value.toLocaleString("es-PE")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

const compact = (n: number) => (n >= 10_000 ? `${n / 1000}K` : n.toLocaleString("es-PE"));

function NoData({ text }: { text: string }) {
  return <p className="rounded-2xl bg-muted px-4 py-6 text-center text-sm text-muted-fg">{text}</p>;
}

const SERIES = {
  visitors: { tab: "Visitantes", unit: ["visitante", "visitantes"] },
  accounts: { tab: "Cuentas", unit: ["cuenta nueva", "cuentas nuevas"] },
  events: { tab: "Versus", unit: ["versus creado", "versus creados"] },
  players: { tab: "Inscritos", unit: ["jugador inscrito", "jugadores inscritos"] },
} as const satisfies Record<string, { tab: string; unit: [string, string] }>;
type SeriesKey = keyof typeof SERIES;

/** Crecimiento por día, una serie a la vez. */
export function GrowthChart({ days, before, comparable }: { days: ({ day: string } & Record<SeriesKey, number>)[]; before: Record<SeriesKey, number>; comparable: Record<SeriesKey, boolean> }) {
  const [series, setSeries] = useState<SeriesKey>("visitors");
  const { unit } = SERIES[series];
  const total = days.reduce((sum, d) => sum + d[series], 0);
  const diff = comparable[series] ? change(total, before[series]) : null;
  const points = days.map((d) => {
    const label = formatShortDay(limaDateTime(d.day, "12:00"));
    return { label, tick: label.split(", ")[1] ?? label, value: d[series] };
  });
  const last = days.length - 1;
  return (
    <div className="surface space-y-4 p-4 sm:p-5">
      <div role="group" aria-label="Qué ver" className="flex flex-wrap gap-2">
        {(Object.keys(SERIES) as SeriesKey[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={series === key}
            onClick={() => setSeries(key)}
            className={cn("h-10 rounded-full px-3.5 text-sm font-bold transition", series === key ? "bg-primary text-primary-fg" : "bg-muted text-muted-fg hover:text-fg")}
          >
            {SERIES[key].tab}
          </button>
        ))}
      </div>
      <p>
        <strong>
          {total.toLocaleString("es-PE")} {total === 1 ? unit[0] : unit[1]}
        </strong>{" "}
        en {days.length} días
        {diff === null ? "." : diff === 0 ? ", igual que en los días anteriores." : `, ${Math.abs(diff)}% ${diff > 0 ? "más" : "menos"} que en los ${days.length} días anteriores.`}
      </p>
      <Columns key={series} points={points} unit={unit} name={`${SERIES[series].tab} por día`} ticks={[0, Math.round(last / 2), last]} />
    </div>
  );
}

/** Visitas por hora del día (Lima). */
export function HourChart({ hours }: { hours: number[] }) {
  const points = hours.map((value, h) => ({ label: `${String(h).padStart(2, "0")}:00`, tick: `${h}h`, value }));
  return <Columns points={points} unit={["visita", "visitas"]} name="Visitas por hora del día" ticks={[0, 6, 12, 18, 23]} />;
}
