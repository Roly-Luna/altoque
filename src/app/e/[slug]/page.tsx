import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { CalendarDays, Clock, MapPin, Users } from "lucide-react";
import { getPublicEvent, isOpenForPayments } from "@/server/events";
import { CheckoutForm } from "@/components/checkout-form";
import { Alert, ButtonLink, Progress } from "@/components/ui";
import { currentOrganizer } from "@/server/session";
import { playerPayments } from "@/server/registrations";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { modalityLabel } from "@/lib/validators";
import { formatCourt, formatDay, formatMoney, formatTimeRange, mapsLink } from "@/lib/format";

export const dynamic = "force-dynamic";
const loadEvent = cache(getPublicEvent);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const event = await loadEvent((await params).slug);
  if (!event) return { title: "Evento no encontrado" };
  return {
    title: event.name,
    description: `${formatDay(event.starts_at)} · ${event.venue} · ${formatMoney(event.price_cents)} por persona`,
  };
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const event = await loadEvent((await params).slug);
  if (!event) notFound();
  const player = await currentOrganizer();
  const payments = player ? await playerPayments(event.id, player.id) : [];

  const free = Math.max(event.capacity - event.taken, 0);
  const open = isOpenForPayments(event);
  const court = formatCourt(event.field_label, event.court_label);
  const location = [event.venue, event.address, event.district].filter(Boolean).join(" · ");

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-lg px-4 py-8">
        <p className="text-sm font-medium text-primary">{event.organizer_name}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-balance">{event.name}</h1>

        <ul className="mt-5 space-y-2 text-[15px]">
          <li className="flex items-center gap-2.5 text-xl font-bold text-primary">
            <CalendarDays className="size-4 text-muted-fg" aria-hidden />
            {formatDay(event.starts_at)}
          </li>
          <li className="flex flex-wrap items-center gap-2.5 text-lg font-semibold">
            <Clock className="size-4 text-muted-fg" aria-hidden />
            {formatTimeRange(event.starts_at, event.ends_at)}
            {event.modality && ` · ${modalityLabel(event.modality)}`}
          </li>
          <li className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 size-4 shrink-0 text-muted-fg" aria-hidden />
            <div>
              {location}
              {court && <span className="block font-medium">{court}</span>}
              <a className="text-sm font-medium text-primary underline underline-offset-2" href={mapsLink(event)} target="_blank" rel="noreferrer">
                Ver en Google Maps
              </a>
            </div>
          </li>
        </ul>

        {event.photo_v && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/foto/${event.id}?v=${event.photo_v}`} alt={`Vista de la cancha en ${event.venue}`} className="mt-5 max-h-72 w-full rounded-xl border object-cover" />
        )}

        <div className="mt-5 flex items-end justify-between gap-4 rounded-xl border p-4">
          <div>
            <p className="text-sm text-muted-fg">Por persona</p>
            <p className="text-2xl font-bold tabular">{formatMoney(event.price_cents)}</p>
          </div>
          <div className="w-40 text-right">
            <p className="flex items-center justify-end gap-1.5 text-sm font-medium">
              <Users className="size-4 text-muted-fg" aria-hidden />
              {free > 0 ? `${free} cupo${free === 1 ? "" : "s"} libre${free === 1 ? "" : "s"}` : "Completo"}
            </p>
            <div className="mt-2">
              <Progress value={event.taken} max={event.capacity} label={`${event.taken} de ${event.capacity} cupos ocupados`} />
            </div>
          </div>
        </div>

        {event.notes && <p className="mt-4 whitespace-pre-line rounded-xl bg-muted p-4 text-sm">{event.notes}</p>}

        <section className="mt-6 space-y-4" aria-label="Pagar mi cupo">
          {payments.map(({ code, status }) => (
            <ButtonLink key={code} href={`/p/${code}`} className="w-full" variant="outline">
              {{ APPROVED: "Cupo confirmado", REJECTED: "Pago rechazado", PENDING: "Pago en revisión" }[status]} · Ver detalle
            </ButtonLink>
          ))}
          {event.status === "CANCELED" ? (
            <Alert tone="bad">Este evento fue cancelado.</Alert>
          ) : payments.some((p) => p.status !== "REJECTED") ? null : !open ? (
            <Alert>Este evento ya no recibe pagos.</Alert>
          ) : free === 0 ? (
            <Alert tone="warn">Ya no quedan cupos. Pregúntale a quien organiza si abre más.</Alert>
          ) : !event.yape_phone && !event.plin_phone ? (
            <Alert tone="warn">Quien organiza todavía no configuró sus datos de cobro.</Alert>
          ) : !player ? (
            <>
              <ButtonLink href={`/ingresar?next=/e/${event.slug}`} size="lg" className="w-full">Unirme al partido</ButtonLink>
              <p className="text-center text-sm text-muted-fg">Inicia sesión o crea tu cuenta para pagar. Quien organiza confirma tu cupo.</p>
            </>
          ) : (
            <CheckoutForm
              playerName={player.name}
              slug={event.slug}
              priceCents={event.price_cents}
              free={free}
              holderName={event.holder_name ?? event.organizer_name}
              organizerId={event.organizer_id}
              yapePhone={event.yape_phone}
              plinPhone={event.plin_phone}
              hasQr={event.has_qr}
            />
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
