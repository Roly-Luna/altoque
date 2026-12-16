"use client";

import { useState } from "react";
import { formatMoney, formatShortDay, limaDateTime } from "@/lib/format";
import { cn } from "./ui";

/** Cobrado por día. Al pasar el mouse, tocar o enfocar una barra muestra su monto. */
export function IncomeChart({ days }: { days: { date: string; cents: number }[] }) {
  const max = Math.max(...days.map((d) => d.cents));
  const peak = days.findIndex((d) => d.cents === max);
  const [active, setActive] = useState<number | null>(null);
  const shown = days[active ?? peak]!;
  const label = (date: string) => formatShortDay(limaDateTime(date, "12:00"));
  const dense = days.length > 7;

  return (
    <figure className="surface p-5">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="font-display text-base font-bold">Cobrado por día</span>
        <span className="text-muted-fg" aria-live="polite">
          {active === null && "Mejor día: "}
          {label(shown.date)} · <strong className="tabular text-fg">{formatMoney(shown.cents)}</strong>
        </span>
      </figcaption>
      <div className="mt-4 flex h-36 border-b" onMouseLeave={() => setActive(null)}>
        {days.map((d, i) => (
          <button
            key={d.date}
            type="button"
            aria-label={`${label(d.date)}: ${formatMoney(d.cents)}`}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            onClick={() => setActive(i)}
            className={cn("flex h-full min-w-0 flex-1 items-end justify-center px-px", active === i && "bg-muted")}
          >
            {d.cents > 0 && <span className="w-full max-w-6 origin-bottom animate-grow-y rounded-t bg-primary" style={{ height: `${Math.max((d.cents / max) * 100, 2)}%` }} />}
          </button>
        ))}
      </div>
      <div className="mt-1 flex text-[11px] text-muted-fg tabular" aria-hidden>
        {days.map((d, i) => (
          <span key={d.date} className="min-w-0 flex-1 whitespace-nowrap text-center">
            {!dense ? label(d.date).split(",")[0] : i % 5 === 0 ? Number(d.date.slice(8)) : ""}
          </span>
        ))}
      </div>
    </figure>
  );
}
