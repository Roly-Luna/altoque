import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Camera, CalendarDays, MapPin, Megaphone, Navigation, Users, Video } from "lucide-react";
import { getPublicEvent, isOpenForPayments, listEventTeams } from "@/server/events";
import { eventRoster } from "@/server/registrations";
import { PlayersList } from "@/components/players-list";
import { rosterEntries } from "@/lib/share-text";
import { aiReaderConfigured } from "@/server/receipt-ai";
import { CheckoutForm } from "@/components/checkout-form";
import { Alert, IconTile, Progress } from "@/components/ui";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { modalityLabel } from "@/lib/validators";
import { formatCourt, formatDay, formatMoney, formatTimeRange, mapsLink } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const event = await getPublicEvent((await params).slug);
  if (!event) return { title: "Versus no encontrado" };
  return {
    title: event.name,
    description: `${formatDay(event.starts_at)} · ${event.venue} · ${formatMoney(event.price_cents)} por persona`,
  };
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const event = await getPublicEvent((await params).slug);
  if (!event) notFound();

  const [roster, teams] = await Promise.all([eventRoster(event.id), listEventTeams(event.id)]);
  const open = event.capacity - event.reserved_spots;
  const free = Math.max(open - event.taken, 0);
  const receiving = isOpenForPayments(event);
  const court = formatCourt(event.field_label, event.court_label);
  const location = [event.address, event.district].filter(Boolean).join(" · ");

  const price = formatMoney(event.price_cents);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto grid max-w-6xl items-start gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-10 lg:py-10">
        <section className="stagger space-y-4">
          <div className="pitch overflow-hidden rounded-3xl">
            {event.photo_v && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/foto/${event.id}?v=${event.photo_v}`} alt={`Vista de la cancha en ${event.venue}`} className="h-44 w-full object-cover sm:h-64" />
            )}
            <div className="p-5 sm:p-7">
              <p className="text-sm font-semibold text-lime">Organiza {event.organizer_name}</p>
              <h1 className="mt-1 text-3xl font-extrabold text-balance sm:text-4xl">{event.name}</h1>
              <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
                <p>
                  <span className="font-display text-3xl font-extrabold tabular">{price}</span> <span className="text-white/85">por persona</span>
                </p>
                <p className="flex items-center gap-2 rounded-full bg-lime px-4 py-1.5 font-bold text-lime-fg">
                  <Users className="size-4" aria-hidden />
                  {free > 1 ? `Quedan ${free} cupos` : free === 1 ? "¡Queda 1 cupo!" : "Completo"}
                </p>
              </div>
            </div>
          </div>

          <Progress value={event.taken} max={open} label={`${event.taken} de ${open} cupos ocupados`} />

          <ul className="surface divide-y">
            <li className="flex items-center gap-4 p-4">
              <IconTile icon={CalendarDays} />
              <div>
                <p className="font-bold">{formatDay(event.starts_at)}</p>
                <p className="text-muted-fg">
                  {formatTimeRange(event.starts_at, event.ends_at)}
                  {event.modality && ` · ${modalityLabel(event.modality)}`}
                </p>
              </div>
            </li>
            <li className="flex items-center gap-4 p-4">
              <IconTile icon={MapPin} tone="sky" />
              <div className="min-w-0 flex-1">
                <p className="font-bold">
                  {event.venue}
                  {court && `, ${court}`}
                </p>
                {location && <p className="text-muted-fg">{location}</p>}
                <a className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-primary underline underline-offset-4" href={mapsLink(event)} target="_blank" rel="noreferrer">
                  <Navigation className="size-4" aria-hidden /> Cómo llegar
                </a>
              </div>
            </li>
            {(event.has_drone || event.has_photos) && (
              <li className="flex flex-wrap items-center gap-2 p-4">
                {event.has_drone && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-soft px-3 py-1.5 text-sm font-bold text-violet">
                    <Video className="size-4" aria-hidden /> Con dron
                  </span>
                )}
                {event.has_photos && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-soft px-3 py-1.5 text-sm font-bold text-sky">
                    <Camera className="size-4" aria-hidden /> Con fotos
                  </span>
                )}
              </li>
            )}
            {event.notes && (
              <li className="flex items-start gap-4 p-4">
                <IconTile icon={Megaphone} tone="sun" />
                <p className="self-center whitespace-pre-line">{event.notes}</p>
              </li>
            )}
          </ul>
          <div className="hidden lg:block">
            <PlayersList entries={rosterEntries(roster)} teams={teams} capacity={event.capacity} reserved={event.reserved_spots} />
          </div>
        </section>

        <section aria-label="Pagar mi cupo" className="min-w-0 space-y-6">
          {event.status === "CANCELED" ? (
            <Alert tone="bad">Este versus fue cancelado.</Alert>
          ) : !receiving ? (
            <Alert>Este versus ya no recibe pagos.</Alert>
          ) : open <= 0 ? (
            <Alert>Este partido ya tiene sus equipos completos.</Alert>
          ) : free === 0 ? (
            <Alert tone="warn">Ya no quedan cupos. Pregúntale a quien organiza si abre más.</Alert>
          ) : !event.yape_phone && !event.plin_phone ? (
            <Alert tone="warn">Quien organiza todavía no configuró sus datos de cobro.</Alert>
          ) : (
            <CheckoutForm
              slug={event.slug}
              priceCents={event.price_cents}
              free={free}
              payee={{
                holderName: event.holder_name ?? event.organizer_name,
                yapePhone: event.yape_phone,
                plinPhone: event.plin_phone,
                qrUrl: event.qr_v ? `/api/qr/${event.organizer_id}?v=${event.qr_v}` : null,
              }}
              aiReader={aiReaderConfigured()}
            />
          )}
          <div className="lg:hidden">
            <PlayersList entries={rosterEntries(roster)} teams={teams} capacity={event.capacity} reserved={event.reserved_spots} />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
