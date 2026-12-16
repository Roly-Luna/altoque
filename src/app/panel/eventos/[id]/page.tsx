import { notFound } from "next/navigation";
import { ExternalLink, Pencil, Repeat2 } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { getOwnedEventWithStats } from "@/server/events";
import { listRegistrations } from "@/server/registrations";
import { isAppError } from "@/server/errors";
import { absoluteUrl } from "@/server/url";
import { ButtonLink, PageHeader, Progress, StatusBadge, cn } from "@/components/ui";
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

  const live = !finished && event.status !== "CANCELED";

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/panel", label: "Eventos" }}
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {event.name} <StatusBadge status={badge} />
          </span>
        }
        text={`${formatDay(event.starts_at)}, ${formatTimeRange(event.starts_at, event.ends_at)} · ${place} · ${formatMoney(event.price_cents)} por persona`}
      />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <div className="space-y-4 lg:sticky lg:top-6">
          <section className="surface space-y-4 p-5">
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Cupos", value: `${event.taken}/${event.capacity}`, style: "" },
                { label: "Cobrado", value: formatMoney(event.approved_cents), style: "text-sky" },
                { label: "Por validar", value: event.pending_count, style: event.pending_count ? "text-warn" : "" },
              ].map((d) => (
                <div key={d.label}>
                  <p className={cn("font-display text-xl font-extrabold tabular", d.style)}>{d.value}</p>
                  <p className="text-sm text-muted-fg">{d.label}</p>
                </div>
              ))}
            </div>
            <Progress value={event.taken} max={event.capacity} label={`${event.taken} de ${event.capacity} cupos`} />
          </section>
          {live && <ShareButtons url={url} text={shareText} />}
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={`/e/${event.slug}`} variant="outline" size="sm" target="_blank">
              <ExternalLink className="size-4" aria-hidden /> Ver página
            </ButtonLink>
            {live && (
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
        </div>
        <div className="min-w-0">
          <RegistrationsList
            registrations={registrations.map((r) => ({ ...r, created_at: r.created_at.toISOString(), reviewed_at: r.reviewed_at?.toISOString() ?? null }))}
            eventName={event.name}
          />
        </div>
      </div>
    </div>
  );
}
