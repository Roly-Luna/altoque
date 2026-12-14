import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";
import { formatMoney, formatTimeRange } from "@shared/format";
import { modalityLabel } from "@shared/labels";
import { Badge } from "@/components/ui/badge";
import { DateBlock } from "./date-block";
import type { PublicEventListItem } from "@backend/modules/events/public.service";

export function EventRow({ event }: { event: PublicEventListItem }) {
  const full = event.available === 0;
  return (
    <li>
      <Link href={`/events/${event.slug}`} className="group flex items-center gap-4 px-4 py-4 transition-colors hover:bg-muted sm:px-5">
        <DateBlock date={event.startsAt} />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate font-medium group-hover:underline">{event.name}</p>
          <p className="flex items-center gap-1 truncate text-sm text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">
              {event.venue}
              {event.district ? ` · ${event.district}` : ""}
            </span>
          </p>
          <p className="text-sm text-muted-foreground">
            <span className="tabular">{formatTimeRange(event.startsAt, event.endsAt)}</span> · {modalityLabel[event.modality]} · {event.organizerName}
          </p>
        </div>
        <div className="hidden shrink-0 flex-col items-end gap-1.5 sm:flex">
          <span className="tabular font-semibold">{event.priceCents === 0 ? "Gratis" : formatMoney(event.priceCents)}</span>
          {full ? <Badge tone="warning">Lleno · lista de espera</Badge> : <Badge tone="success">{event.available} cupos</Badge>}
        </div>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
      <div className="flex items-center gap-2 px-4 pb-3 sm:hidden">
        <span className="tabular text-sm font-semibold">{event.priceCents === 0 ? "Gratis" : formatMoney(event.priceCents)}</span>
        {full ? <Badge tone="warning">Lleno</Badge> : <Badge tone="success">{event.available} cupos</Badge>}
      </div>
    </li>
  );
}
