import { APP_TIME_ZONE } from "@shared/format";

const day = new Intl.DateTimeFormat("es-PE", { timeZone: APP_TIME_ZONE, day: "2-digit" });
const month = new Intl.DateTimeFormat("es-PE", { timeZone: APP_TIME_ZONE, month: "short" });
const weekday = new Intl.DateTimeFormat("es-PE", { timeZone: APP_TIME_ZONE, weekday: "short" });

/** Bloque de fecha compacto (hora de Lima). */
export function DateBlock({ date }: { date: Date | string }) {
  const d = new Date(date);
  return (
    <div className="flex w-14 shrink-0 flex-col items-center rounded-md border border-border bg-muted py-1.5 text-center leading-none">
      <span className="text-[11px] font-medium uppercase text-muted-foreground">{weekday.format(d).replace(".", "")}</span>
      <span className="tabular mt-1 text-xl font-semibold">{day.format(d)}</span>
      <span className="mt-1 text-[11px] uppercase text-muted-foreground">{month.format(d).replace(".", "")}</span>
    </div>
  );
}
