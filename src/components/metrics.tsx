import type { ReactNode } from "react";
import { ArrowDown, ArrowRight, ArrowUp, TriangleAlert, type LucideIcon } from "lucide-react";
import type { CohortRow, Metric } from "@/server/insights";
import { percentText, worstStep, type FunnelStep } from "@/lib/insights";
import { formatShortDay, limaDateTime } from "@/lib/format";
import { IconTile, cn, type Tone } from "./ui";

// Piezas de /admin/metricas. Un solo color para todas las barras: la identidad la da el texto, no el color.

const number = (n: number) => n.toLocaleString("es-PE");
export const dayLabel = (day: string) => formatShortDay(limaDateTime(day, "12:00"));

/** Bloque que responde una pregunta, con la respuesta en una frase. */
export function Question({ title, answer, children }: { title: string; answer: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-extrabold text-balance sm:text-2xl">{title}</h2>
        <p className="mt-1 max-w-2xl text-muted-fg">{answer}</p>
      </div>
      {children}
    </section>
  );
}

export function Panel({ title, note, children, className }: { title: string; note?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("surface min-w-0 space-y-3 p-4 sm:p-5", className)}>
      <div>
        <h3 className="font-bold">{title}</h3>
        {note && <p className="text-sm text-muted-fg">{note}</p>}
      </div>
      {children}
    </div>
  );
}

export function Missing({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-muted px-4 py-5 text-center text-sm text-muted-fg">{children}</p>;
}

/** Número con su cambio contra el periodo anterior. */
export function MetricStat({ icon, tone, label, metric, format = number, detail }: { icon: LucideIcon; tone?: Tone; label: string; metric: Metric; format?: (n: number) => string; detail?: string }) {
  const { value, before, change } = metric;
  const Arrow = change === null || change === 0 ? ArrowRight : change > 0 ? ArrowUp : ArrowDown;
  return (
    <div className="surface flex min-w-0 flex-col gap-2 p-3.5 sm:p-5">
      <div className="flex items-center gap-2.5">
        <IconTile icon={icon} tone={tone} className="size-9 rounded-xl" />
        <p className="text-sm font-medium leading-tight text-muted-fg">{label}</p>
      </div>
      <p className="font-display text-xl font-bold leading-tight sm:text-3xl">{format(value)}</p>
      {change !== null ? (
        <p className="text-sm text-muted-fg">
          <span className={cn("inline-flex items-center gap-0.5 font-bold", change > 0 ? "text-ok" : change < 0 ? "text-bad" : "text-fg")}>
            <Arrow className="size-4" aria-hidden />
            {change > 0 && "+"}
            {change}%
          </span>{" "}
          · antes {format(before)}
        </p>
      ) : (
        <p className="text-sm text-muted-fg">{value === 0 && before === 0 ? "Sin movimiento todavía" : before === 0 ? `Antes: ${format(0)}` : "Aún sin comparación"}</p>
      )}
      {detail && <p className="text-sm text-muted-fg">{detail}</p>}
    </div>
  );
}

/** Barras horizontales ordenadas. Con `share`, también dice qué parte es del total. Un 0 se muestra como 0. */
export function Bars({ items, share, empty }: { items: { key: string; label: string; value: number; text?: string }[]; share?: boolean; empty: string }) {
  const max = Math.max(0, ...items.map((i) => i.value));
  const total = items.reduce((sum, i) => sum + i.value, 0);
  if (items.length === 0) return <Missing>{empty}</Missing>;
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.key} title={`${i.label}: ${number(i.value)}`}>
          <p className="flex justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-medium">{i.label}</span>
            <span className="shrink-0 font-bold tabular">{i.text ?? number(i.value)}{share && total > 0 && <span className="font-medium text-muted-fg"> · {percentText(i.value, total)}</span>}</span>
          </p>
          <div className="mt-1 h-2 rounded-r bg-muted" aria-hidden>
            <div className="h-full origin-left animate-grow-x rounded-r bg-primary" style={{ width: `${i.value > 0 ? Math.max((i.value / max) * 100, 1) : 0}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Embudo: cada paso con el % que llegó desde el anterior. Marca dónde se pierde más. */
export function Funnel({ title, note, steps }: { title: string; note: string; steps: FunnelStep[] }) {
  const max = Math.max(...steps.map((s) => s.value));
  const worst = worstStep(steps);
  return (
    <Panel title={title} note={note}>
      {max === 0 ? (
        <Missing>Todavía no hay datos en estos días. Comparte el link de la app para empezar a medir.</Missing>
      ) : (
        <ol className="space-y-3">
          {steps.map((s, i) => {
            const previous = steps[i - 1];
            const rate = previous && percentText(s.value, previous.value);
            return (
              <li key={s.label} className={cn("-mx-2 rounded-xl px-2 py-1.5", i === worst && "bg-warn-soft")}>
                <p className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-medium">
                    {i + 1}. {s.label}
                  </span>
                  <span className="shrink-0">
                    <strong className="tabular">{number(s.value)}</strong>
                    {rate && <span className={i === worst ? "text-warn" : "text-muted-fg"}> · {rate} del paso anterior</span>}
                  </span>
                </p>
                <div className={cn("mt-1 h-2.5 rounded-r", i === worst ? "bg-card" : "bg-muted")} aria-hidden>
                  <div className="h-full origin-left animate-grow-x rounded-r bg-primary" style={{ width: `${Math.max((s.value / max) * 100, s.value > 0 ? 1 : 0)}%` }} />
                </div>
                {i === worst && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-sm font-bold text-warn">
                    <TriangleAlert className="size-4 shrink-0" aria-hidden /> Aquí se pierde más gente
                  </p>
                )}
                {previous && s.value > previous.value && <p className="mt-1 text-sm text-muted-fg">Son más que en el paso anterior: hay quien llega directo a este paso.</p>}
                {!!s.waiting && <p className="mt-1 text-sm text-muted-fg">{s.waitingText}</p>}
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}

const DAY_NAMES = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const DAY_SHORT = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];
export const slotLabel = (s: { dow: number; hour: number }) => `${DAY_NAMES[s.dow]} a las ${String(s.hour).padStart(2, "0")}:00`;

// Un solo tono, de claro a oscuro (validado contra --card en ambos temas). El número va siempre escrito.
const HEAT = [
  { background: "color-mix(in srgb, var(--primary) 46%, var(--card))", color: "var(--fg)" },
  { background: "color-mix(in srgb, var(--primary) 72%, var(--card))", color: "light-dark(#0a2015, #032313)" },
  { background: "var(--primary)", color: "var(--primary-fg)" },
];

/** Días × horas de inicio. Las horas van hacia abajo para que quepa en el celular. */
export function HeatMap({ slots }: { slots: { dow: number; hour: number; count: number }[] }) {
  if (slots.length === 0) return <Missing>Cuando se creen versus, aquí verás qué días y horas se repiten.</Missing>;
  const max = Math.max(...slots.map((s) => s.count));
  const first = Math.min(...slots.map((s) => s.hour));
  const last = Math.max(...slots.map((s) => s.hour));
  const found = new Map(slots.map((s) => [`${s.dow}-${s.hour}`, s.count]));
  return (
    <table className="w-full table-fixed border-separate border-spacing-0.5 text-center text-xs tabular">
      <caption className="sr-only">Versus creados por día y hora de inicio</caption>
      <thead>
        <tr className="text-muted-fg">
          <th scope="col" className="w-12 font-medium">
            <span className="sr-only">Hora</span>
          </th>
          {DAY_SHORT.map((d, i) => (
            <th key={d} scope="col" className="pb-1 font-semibold" aria-label={DAY_NAMES[i]}>
              {d}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: last - first + 1 }, (_, i) => first + i).map((hour) => (
          <tr key={hour}>
            <th scope="row" className="pr-1.5 text-right font-medium text-muted-fg">
              {String(hour).padStart(2, "0")}:00
            </th>
            {DAY_SHORT.map((_, dow) => {
              const n = found.get(`${dow}-${hour}`) ?? 0;
              return (
                <td key={dow} title={n ? `${slotLabel({ dow, hour })}: ${n}` : undefined} className="h-7 rounded bg-muted font-bold" style={n ? HEAT[Math.ceil((n / max) * HEAT.length) - 1] : undefined}>
                  {n || ""}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** De quienes crearon su cuenta cada semana, qué parte volvió en las siguientes. */
export function Cohorts({ rows }: { rows: CohortRow[] }) {
  if (rows.length === 0) return <Missing>Cuando se creen cuentas, aquí verás cuántos organizadores regresan cada semana.</Missing>;
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-[13px] tabular sm:text-sm">
          <thead>
            <tr className="text-xs text-muted-fg">
              <th scope="col" className="pb-2 pr-2 text-left font-semibold">
                Semana
              </th>
              <th scope="col" className="px-0.5 pb-2 font-semibold">
                Cuentas
              </th>
              {rows[0]!.back.map((_, i) => (
                <th key={i} scope="col" className="px-0.5 pb-2 font-semibold" aria-label={`Volvieron ${i + 1} ${i ? "semanas" : "semana"} después`}>
                  +{i + 1}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.week} className="border-t">
                <th scope="row" className="whitespace-nowrap py-2 pr-2 text-left font-medium">
                  {dayLabel(r.week).split(", ")[1]}
                </th>
                <td className="px-0.5 text-center font-bold">{r.size}</td>
                {r.back.map((n, i) => (
                  <td key={i} title={n === null ? undefined : `${n} de ${r.size}`} className={cn("px-0.5 text-center", !n && "text-muted-fg")}>
                    {n === null ? "–" : `${percentText(n, r.size)}${r.current === i ? "*" : ""}`}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted-fg">«+1» es la semana siguiente a crear la cuenta. Con *: esa semana aún no termina y puede subir. Con –: todavía no hay dato.</p>
    </>
  );
}
