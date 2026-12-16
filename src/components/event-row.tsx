import Link from "next/link";
import { ArrowRight, Clock3, MapPin } from "lucide-react";
import type { ListedEvent } from "@/server/events";
import type { ListedTournament } from "@/server/tournaments";
import { formatMoney, formatTimeRange, TIME_ZONE } from "@/lib/format";
import { modalityLabel } from "@/lib/validators";
import { buttonClasses } from "./ui";

const part = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("es-PE", { timeZone: TIME_ZONE, ...options });
  return (d: Date) => format.format(d).replace(".", "");
};
const weekday = part({ weekday: "short" });
const day = part({ day: "2-digit" });
const month = part({ month: "short" });

export function EventRow({ event }: { event: ListedEvent | ListedTournament }) {
  const match = "available" in event;
  const join = match && event.available > 0;
  return (
    <li>
      <Link href={`/${match ? "e" : "t"}/${event.slug}`} prefetch={false}
        className="group block rounded-2xl border bg-bg p-4 shadow-sm transition hover:border-primary hover:shadow-md sm:p-5">
        <div className="flex items-start gap-4">
          <time dateTime={event.starts_at.toISOString()}
            className="flex w-16 shrink-0 flex-col items-center rounded-xl bg-lime-fg py-2 text-xs font-bold tracking-wider text-white uppercase sm:w-20">
            {weekday(event.starts_at)}
            <span className="tabular text-4xl font-black tracking-tight text-lime sm:text-5xl">{day(event.starts_at)}</span>
            {month(event.starts_at)}
          </time>
          <div className="min-w-0 space-y-1 text-sm [overflow-wrap:anywhere]">
            <p className="tabular flex items-center gap-1.5 font-bold">
              <Clock3 aria-hidden className="size-4 shrink-0" />{formatTimeRange(event.starts_at, event.ends_at)}
            </p>
            <h3 className="text-lg leading-tight font-bold group-hover:underline">{event.name}</h3>
            <p className="flex gap-1 text-muted-fg">
              <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" />
              {[event.venue, event.district].filter(Boolean).join(" · ")}
            </p>
            {match && <p className="text-muted-fg">{[event.modality && modalityLabel(event.modality), event.organizer_name].filter(Boolean).join(" · ")}</p>}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {match ? (
              <>
                <strong className="tabular text-lg">{formatMoney(event.price_cents)}</strong>
                <span className={`rounded-full px-2 py-1 text-xs font-bold ${join ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn"}`}>
                  {!join ? "Sin cupos" : event.available === 1 ? "Último cupo" : `${event.available} cupos`}
                </span>
              </>
            ) : (
              <span className="text-sm"><strong>{event.teams} equipos</strong> · {event.matches} {event.matches === 1 ? "partido" : "partidos"}</span>
            )}
          </div>
          <span className={buttonClasses(join ? "lime" : "outline", "md", "group-hover:brightness-95")}>
            {join ? "Unirme" : match ? "Ver partido" : "Ver torneo"} <ArrowRight aria-hidden className="size-4" />
          </span>
        </div>
      </Link>
    </li>
  );
}
