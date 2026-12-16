import Link from "next/link";
import { Clock, MapPin } from "lucide-react";
import type { ListedEvent } from "@/server/events";
import { formatMoney, formatTimeRange, TIME_ZONE } from "@/lib/format";
import { modalityLabel } from "@/lib/validators";
import { cn } from "./ui";

const part = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("es-PE", { timeZone: TIME_ZONE, ...options });
  return (d: Date) => format.format(d).replace(".", "");
};
const weekday = part({ weekday: "short" });
const day = part({ day: "2-digit" });
const month = part({ month: "short" });

/** Fecha como hoja de calendario: se reconoce de un vistazo. */
export function DateTile({ date, className }: { date: Date; className?: string }) {
  return (
    <span className={cn("flex w-15 shrink-0 flex-col overflow-hidden rounded-2xl border bg-card text-center leading-none", className)}>
      <span className="bg-primary py-1 text-[11px] font-bold uppercase text-primary-fg">{weekday(date)}</span>
      <span className="font-display tabular pt-1.5 text-2xl font-extrabold">{day(date)}</span>
      <span className="pb-1.5 text-[11px] font-semibold uppercase text-muted-fg">{month(date)}</span>
    </span>
  );
}

/** Evento abierto, como tarjeta. */
export function EventRow({ event }: { event: ListedEvent }) {
  const full = event.available === 0;
  const few = event.available <= 3;
  return (
    <li className="min-w-0">
      <Link href={`/e/${event.slug}`} className="surface surface-link flex h-full flex-col gap-4 p-4">
        <div className="flex gap-4">
          <DateTile date={event.starts_at} />
          <div className="min-w-0 flex-1">
            <p className="font-display truncate text-lg font-bold">{event.name}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-fg">
              <Clock className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{[formatTimeRange(event.starts_at, event.ends_at), event.modality && modalityLabel(event.modality)].filter(Boolean).join(" · ")}</span>
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-fg">
              <MapPin className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{[event.venue, event.district].filter(Boolean).join(" · ")}</span>
            </p>
          </div>
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 border-t pt-3">
          <span className="font-display tabular text-xl font-extrabold">{formatMoney(event.price_cents)}</span>
          <span className={cn("rounded-full px-3 py-1 text-sm font-bold", full ? "bg-muted text-muted-fg" : few ? "bg-warn-soft text-warn" : "bg-primary-soft text-ok")}>
            {full ? "Lleno" : few ? `¡${event.available === 1 ? "Queda 1 cupo" : `Quedan ${event.available}`}!` : `${event.available} cupos`}
          </span>
        </div>
      </Link>
    </li>
  );
}
