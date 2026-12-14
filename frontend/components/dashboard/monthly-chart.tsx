"use client";

import { useState } from "react";

interface Point {
  month: string; // "2026-12"
  value: number;
}

const monthFmt = new Intl.DateTimeFormat("es-PE", { month: "short", timeZone: "UTC" });
const monthLong = new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric", timeZone: "UTC" });
const label = (m: string) => monthFmt.format(new Date(`${m}-15T00:00:00Z`)).replace(".", "");
const longLabel = (m: string) => monthLong.format(new Date(`${m}-15T00:00:00Z`));

/**
 * Barras mensuales de UNA sola medida (sin doble eje). Un solo tono, barras
 * finas con extremo redondeado, tooltip al pasar el cursor o enfocar, y una
 * tabla equivalente para lectores de pantalla.
 */
export function MonthlyBarChart({ title, data, format }: { title: string; data: Point[]; format: "money" | "count" }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...data.map((d) => d.value), 1);
  const fmt = (v: number) =>
    format === "money"
      ? new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", maximumFractionDigits: 0 }).format(v / 100)
      : String(v);
  const H = 140;
  const last = data.length - 1;

  return (
    <figure className="space-y-3">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{title}</span>
        <span className="tabular text-xs text-muted-foreground">
          {active !== null ? `${longLabel(data[active]!.month)}: ${fmt(data[active]!.value)}` : `Este mes: ${fmt(data[last]?.value ?? 0)}`}
        </span>
      </figcaption>
      <div className="relative" aria-hidden>
        <div className="flex items-end gap-2 border-b border-border" style={{ height: H }}>
          {data.map((d, i) => {
            const h = d.value === 0 ? 0 : Math.max((d.value / max) * (H - 18), 3);
            return (
              <div
                key={d.month}
                className="group relative flex h-full flex-1 cursor-default items-end justify-center"
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
              >
                {active === i && (
                  <div className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-md border border-border bg-background px-2 py-1 text-xs shadow-md" style={{ bottom: h + 4 }}>
                    <span className="text-muted-foreground">{label(d.month)} · </span>
                    <span className="tabular font-medium">{fmt(d.value)}</span>
                  </div>
                )}
                <div
                  className={`w-full max-w-7 rounded-t-[4px] transition-opacity ${active !== null && active !== i ? "opacity-50" : ""} bg-chart-1`}
                  style={{ height: h }}
                />
              </div>
            );
          })}
        </div>
        <div className="mt-1.5 flex gap-2">
          {data.map((d, i) => (
            <span key={d.month} className={`flex-1 text-center text-[11px] capitalize ${i === last ? "font-medium text-foreground" : "text-muted-foreground"}`}>
              {label(d.month)}
            </span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <thead><tr><th>Mes</th><th>Valor</th></tr></thead>
        <tbody>
          {data.map((d) => <tr key={d.month}><td>{longLabel(d.month)}</td><td>{fmt(d.value)}</td></tr>)}
        </tbody>
      </table>
    </figure>
  );
}
