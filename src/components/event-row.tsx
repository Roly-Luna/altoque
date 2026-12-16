import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";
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

export function EventRow({ event }: { event: ListedEvent }) {
  const full = event.available === 0;
  return (
    <li>
      <Link href={`/e/${event.slug}`} className="group flex items-center gap-3 px-3 py-4 transition hover:bg-muted sm:gap-4 sm:px-5">
        <div className="flex w-14 shrink-0 flex-col items-center rounded-md border bg-muted py-1.5 leading-none">
          <span className="text-[11px] font-medium uppercase text-muted-fg">{weekday(event.starts_at)}</span>
          <span className="tabular mt-1 text-xl font-semibold">{day(event.starts_at)}</span>
          <span className="mt-1 text-[11px] uppercase text-muted-fg">{month(event.starts_at)}</span>
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate font-medium group-hover:underline">{event.name}</p>
          <p className="flex items-center gap-1 text-sm text-muted-fg">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{[event.venue, event.district].filter(Boolean).join(" · ")}</span>
          </p>
          <p className="truncate text-sm text-muted-fg">
            {[formatTimeRange(event.starts_at, event.ends_at), event.modality && modalityLabel(event.modality), event.organizer_name].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="tabular font-semibold">{formatMoney(event.price_cents)}</span>
          <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", full ? "bg-warn-soft text-warn" : "bg-ok-soft text-ok")}>
            {full ? "Lleno" : event.available === 1 ? "1 cupo" : `${event.available} cupos`}
          </span>
        </div>
        <ChevronRight className="hidden size-4 shrink-0 text-muted-fg sm:block" aria-hidden />
      </Link>
    </li>
  );
}
