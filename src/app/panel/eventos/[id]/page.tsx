import { notFound } from "next/navigation";
import { Banknote, CalendarDays, Camera, ExternalLink, MapPin, Pencil, Repeat2, Shield, Video } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { getOwnedEventWithStats, listEventTeams } from "@/server/events";
import { listRegistrations } from "@/server/registrations";
import { isAppError } from "@/server/errors";
import { absoluteUrl } from "@/server/url";
import { ButtonLink, PageHeader, Progress, StatusBadge, cn } from "@/components/ui";
import { ShareButtons } from "@/components/share-buttons";
import { EventStatusActions } from "@/components/event-status-actions";
import { RegistrationsList } from "@/components/registrations-list";
import { RosterCard, type RosterPlayer } from "@/components/roster-card";
import { formatCourt, formatDay, formatMoney, formatTimeRange } from "@/lib/format";
import { announcementText, rosterEntries, rosterText, teamLabel } from "@/lib/share-text";

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const organizer = await requireOrganizer();
  const { id } = await params;
  const event = await getOwnedEventWithStats(organizer.id, id).catch((e) => (isAppError(e) ? null : Promise.reject(e)));
  if (!event) notFound();
  const [registrations, teams] = await Promise.all([listRegistrations(organizer.id, event.id), listEventTeams(event.id)]);
  const shareTeams = teams.map((t) => ({ name: t.name, fullPaid: t.full_paid }));
  const open = event.capacity - event.reserved_spots;

  const now = new Date();
  const finished = event.ends_at <= now;
  const started = event.starts_at <= now;
  const badge = event.status === "CANCELED" ? "CANCELED" : finished ? "FINISHED" : event.status;
  const url = await absoluteUrl(`/e/${event.slug}`);
  const place = [event.venue, formatCourt(event.field_label, event.court_label)].filter(Boolean).join(" · ");
  const shareText = announcementText({
    name: event.name,
    startsAt: event.starts_at,
    endsAt: event.ends_at,
    place,
    mapsUrl: event.maps_url,
    priceCents: event.price_cents,
    notes: event.notes,
    hasDrone: event.has_drone,
    hasPhotos: event.has_photos,
    teams: shareTeams,
    free: open - event.taken,
    url,
  });
  const entries = rosterEntries(registrations);
  const roster = rosterText({
    name: event.name,
    startsAt: event.starts_at,
    endsAt: event.ends_at,
    place,
    priceCents: event.price_cents,
    capacity: event.capacity,
    reserved: event.reserved_spots,
    teams: shareTeams,
    entries,
    url,
  });
  // Cada jugador de la lista sabe a qué pago pertenece, para marcar arquero o quitarlo.
  const players: RosterPlayer[] = [];
  for (const r of registrations.filter((x) => x.status !== "REJECTED")) {
    const own = rosterEntries([r]);
    own.forEach((e, index) => players.push({ ...e, regId: r.id, index, manual: r.method === "MANUAL", keepers: r.keepers }));
  }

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
        text={
          <ul className="mt-1 grid gap-x-6 gap-y-1.5 sm:grid-cols-2 [&>li]:flex [&>li]:items-center [&>li]:gap-2 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-fg">
            <li>
              <CalendarDays aria-hidden /> {formatDay(event.starts_at)} · {formatTimeRange(event.starts_at, event.ends_at)}
            </li>
            <li>
              <MapPin aria-hidden /> {place}
            </li>
            <li>
              <Banknote aria-hidden /> {formatMoney(event.price_cents)} por persona
            </li>
            {teams.some((t) => t.name || t.full_paid) && (
              <li>
                <Shield aria-hidden /> {teams.map((t, i) => `${teamLabel(t, i)}${t.full_paid ? " (pagó completo)" : ""}`).join(" vs. ")}
              </li>
            )}
            {(event.has_drone || event.has_photos) && (
              <li>
                {event.has_drone ? <Video aria-hidden /> : <Camera aria-hidden />}
                {[event.has_drone && "Con dron", event.has_photos && "Con fotos"].filter(Boolean).join(" · ")}
              </li>
            )}
          </ul>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <div className="space-y-4 lg:sticky lg:top-6">
          <section className="surface space-y-4 p-5">
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: event.reserved_spots ? `Cupos (+${event.reserved_spots} reservados)` : "Cupos", value: `${event.taken}/${open}`, style: "" },
                { label: "Cobrado", value: formatMoney(event.approved_cents), style: "text-sky" },
                { label: "Por validar", value: event.pending_count, style: event.pending_count ? "text-warn" : "" },
              ].map((d) => (
                <div key={d.label}>
                  <p className={cn("font-display text-xl font-extrabold tabular", d.style)}>{d.value}</p>
                  <p className="text-sm text-muted-fg">{d.label}</p>
                </div>
              ))}
            </div>
            <Progress value={event.taken} max={open} label={`${event.taken} de ${open} cupos`} />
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
        <div className="min-w-0 space-y-6">
          <RegistrationsList
            // Los jugadores agregados a mano no tienen captura que revisar: solo aparecen en la lista.
            registrations={registrations.filter((r) => r.method !== "MANUAL").map((r) => ({ ...r, created_at: r.created_at.toISOString(), reviewed_at: r.reviewed_at?.toISOString() ?? null, paid_at: r.paid_at?.toISOString() ?? null }))}
          />
          {(live || entries.length > 0) && (
            <RosterCard
              eventId={event.id}
              eventName={event.name}
              players={players}
              teams={teams}
              capacity={event.capacity}
              reserved={event.reserved_spots}
              text={roster}
              editable={live}
            />
          )}
        </div>
      </div>
    </div>
  );
}
