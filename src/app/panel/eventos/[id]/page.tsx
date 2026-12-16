import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Pencil, Repeat2 } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { getOwnedEventWithStats } from "@/server/events";
import { listRegistrations } from "@/server/registrations";
import { isAppError } from "@/server/errors";
import { absoluteUrl } from "@/server/url";
import { ButtonLink, Progress, StatusBadge } from "@/components/ui";
import { ShareButtons } from "@/components/share-buttons";
import { EventStatusActions } from "@/components/event-status-actions";
import { RegistrationsList } from "@/components/registrations-list";
import { formatCourt, formatDay, formatMoney, formatTimeRange } from "@/lib/format";

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const organizer = await requireOrganizer();
  const { id } = await params;
  const event = await getOwnedEventWithStats(organizer.id, id).catch((e) => (isAppError(e) ? null : Promise.reject(e)));
  if (!event) notFound();
  const registrations = await listRegistrations(organizer.id, event.id);

  const now = new Date();
  const finished = event.ends_at <= now;
  const started = event.starts_at <= now;
  const badge = event.status === "CANCELED" ? "CANCELED" : finished ? "FINISHED" : event.status;
  const url = await absoluteUrl(`/e/${event.slug}`);
  const place = [event.venue, formatCourt(event.field_label, event.court_label)].filter(Boolean).join(" · ");
  const shareText = `⚽ ${event.name}\n${formatDay(event.starts_at)}, ${formatTimeRange(event.starts_at, event.ends_at)}\n📍 ${place}${event.maps_url ? `\n🗺️ ${event.maps_url}` : ""}\n💵 ${formatMoney(event.price_cents)} por persona\nPaga tu cupo aquí 👉 ${url}`;

  return (
    <div className="space-y-6">
      <Link href="/panel" className="inline-flex items-center gap-1 text-sm text-muted-fg hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Eventos
      </Link>

      <header className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold">{event.name}</h1>
          <StatusBadge status={badge} />
        </div>
        <p className="text-sm text-muted-fg">
          {formatDay(event.starts_at)} · {formatTimeRange(event.starts_at, event.ends_at)} · {place} · {formatMoney(event.price_cents)} c/u
        </p>
      </header>

      <section className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border p-3">
          <p className="text-lg font-bold tabular">
            {event.taken}/{event.capacity}
          </p>
          <p className="text-xs text-muted-fg">Cupos</p>
        </div>
        <div className="rounded-xl border p-3">
          <p className="text-lg font-bold tabular">{formatMoney(event.approved_cents)}</p>
          <p className="text-xs text-muted-fg">Cobrado</p>
        </div>
        <div className={`rounded-xl border p-3 ${event.pending_count ? "border-warn/40 bg-warn-soft" : ""}`}>
          <p className="text-lg font-bold tabular">{event.pending_count}</p>
          <p className="text-xs text-muted-fg">Por validar</p>
        </div>
      </section>
      <Progress value={event.taken} max={event.capacity} label={`${event.taken} de ${event.capacity} cupos`} />

      {!finished && event.status !== "CANCELED" && <ShareButtons url={url} text={shareText} />}

      <div className="flex flex-wrap gap-2">
        <ButtonLink href={`/e/${event.slug}`} variant="outline" size="sm" target="_blank">
          <ExternalLink className="size-4" aria-hidden /> Ver página
        </ButtonLink>
        {!finished && event.status !== "CANCELED" && (
          <ButtonLink href={`/panel/eventos/${event.id}/editar`} variant="outline" size="sm">
            <Pencil className="size-4" aria-hidden /> Editar
          </ButtonLink>
        )}
        <ButtonLink href={`/panel/eventos/nuevo?desde=${event.id}`} variant="outline" size="sm">
          <Repeat2 className="size-4" aria-hidden /> Reutilizar
        </ButtonLink>
        <EventStatusActions
          eventId={event.id}
          name={event.name}
          status={event.status}
          started={started}
          finished={finished}
          hasPayments={registrations.length > 0}
        />
      </div>

      <RegistrationsList
        registrations={registrations.map((r) => ({ ...r, created_at: r.created_at.toISOString(), reviewed_at: r.reviewed_at?.toISOString() ?? null }))}
        eventName={event.name}
      />
    </div>
  );
}
