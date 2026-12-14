import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  ClipboardCheck,
  FileSpreadsheet,
  ListOrdered,
  Repeat,
  Share2,
  ShieldCheck,
  Smartphone,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/feedback";
import { EventRow } from "@/components/events/event-row";
import { CapacityBar } from "@/components/events/capacity-bar";
import { getCurrentUser } from "@/lib/auth";
import { listPublicEvents } from "@backend/modules/events/public.service";
import { formatLongDate, formatMoney, formatTimeRange } from "@shared/format";

export const dynamic = "force-dynamic";

const ORGANIZER_BENEFITS = [
  { Icon: CalendarClock, title: "Crea la convocatoria en minutos", text: "Fecha, hora, sede, precio y cupos. Duplica la pichanga de la semana pasada con un clic." },
  { Icon: Wallet, title: "Cobra con tu Yape o Plin", text: "El dinero llega directo a tu cuenta. Revisas cada comprobante y apruebas o rechazas." },
  { Icon: ListOrdered, title: "Cupos y lista de espera", text: "Nadie se queda con el último cupo dos veces. Si alguien se baja, el siguiente en la lista recibe su lugar." },
  { Icon: Users, title: "Equipos y fixture", text: "Arma equipos con colores, mueve jugadores y genera el fixture todos contra todos." },
  { Icon: Trophy, title: "Resultados y tabla", text: "Registra goles y goleadores; la tabla de posiciones se calcula sola." },
  { Icon: FileSpreadsheet, title: "Reportes CSV y PDF", text: "Participantes, pagos, ingresos, equipos y resultados listos para descargar." },
];

const PLAYER_BENEFITS = [
  { Icon: Smartphone, title: "Pensado para el celular", text: "Encuentra pichangas cerca, inscríbete y paga desde tu teléfono." },
  { Icon: ClipboardCheck, title: "Sabes en qué estado estás", text: "Cupo reservado, pago en revisión o confirmado: siempre visible." },
  { Icon: BadgeCheck, title: "Datos de pago claros", text: "Ves el Yape o Plin del organizador y adjuntas tu captura en segundos." },
  { Icon: Share2, title: "Comparte con tu grupo", text: "Envía la convocatoria por WhatsApp con el enlace para inscribirse." },
];

export default async function HomePage() {
  const [user, events] = await Promise.all([getCurrentUser(), listPublicEvents({}, 6)]);
  const next = events.find((e) => e.status === "PUBLISHED") ?? events[0];

  return (
    <>
      {/* Hero */}
      <section className="border-b border-border">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-[1.15fr_1fr]">
          <div className="space-y-6">
            <p className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground">
              <span className="size-1.5 rounded-full bg-chart-1" aria-hidden />
              Pichangas y torneos de fútbol 7 en Perú
            </p>
            <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Tu pichanga, al toque.</h1>
            <p className="max-w-xl text-lg text-muted-foreground">
              Organiza partidos y torneos amateur sin perseguir a nadie por WhatsApp: inscripciones con cupos reales, pagos por Yape o Plin
              que validas tú, equipos, fixture y resultados que todos pueden ver.
            </p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href={user ? "/dashboard" : "/register?next=/dashboard"} size="lg" icon={<ArrowRight className="size-4" />}>
                Organizar mi pichanga
              </ButtonLink>
              <ButtonLink href="/events" size="lg" variant="outline">
                Buscar dónde jugar
              </ButtonLink>
            </div>
            <dl className="flex flex-wrap gap-x-8 gap-y-2 pt-2 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-chart-1" aria-hidden />
                <dt className="sr-only">Pagos</dt>
                <dd>El pago va directo al organizador</dd>
              </div>
              <div className="flex items-center gap-2">
                <Repeat className="size-4 text-chart-1" aria-hidden />
                <dt className="sr-only">Recurrencia</dt>
                <dd>Ideal para pichangas semanales</dd>
              </div>
            </dl>
          </div>

          {next ? (
            <div className="rounded-xl border border-border bg-background p-5 sm:p-6">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Próximo partido abierto</p>
              <h2 className="mt-2 text-xl font-semibold">{next.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {formatLongDate(next.startsAt)} · <span className="tabular">{formatTimeRange(next.startsAt, next.endsAt)}</span>
              </p>
              <p className="text-sm text-muted-foreground">
                {next.venue}
                {next.district ? `, ${next.district}` : ""}
              </p>
              <div className="mt-5 flex items-end justify-between gap-4 border-t border-border pt-4">
                <div>
                  <p className="text-xs text-muted-foreground">Inscripción</p>
                  <p className="tabular text-2xl font-semibold">{next.priceCents === 0 ? "Gratis" : formatMoney(next.priceCents)}</p>
                </div>
                <p className="text-right text-sm text-muted-foreground">Organiza {next.organizerName}</p>
              </div>
              <CapacityBar className="mt-4" taken={next.maxParticipants - next.available} max={next.maxParticipants} />
              <ButtonLink href={`/events/${next.slug}`} className="mt-5 w-full" variant="secondary">
                Ver evento e inscribirme
              </ButtonLink>
            </div>
          ) : null}
        </div>
      </section>

      {/* Cómo funciona */}
      <section className="border-b border-border bg-muted">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight">Cómo funciona</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {[
              ["Crea el evento", "Define sede, horario, precio y cupos. Configura tu Yape o Plin una sola vez."],
              ["Comparte la convocatoria", "Envía el enlace por WhatsApp. Cada jugador se inscribe y reserva su cupo."],
              ["Valida pagos y juega", "Revisa los comprobantes, arma los equipos y registra los resultados."],
            ].map(([title, text], i) => (
              <li key={title} className="flex gap-4">
                <span className="tabular flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                  {i + 1}
                </span>
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Organizadores */}
      <section id="organizadores" className="scroll-mt-20 border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-chart-1">Para organizadores</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">Todo el partido, en un solo lugar</h2>
            <p className="mt-2 text-muted-foreground">Desde la primera pichanga hasta el torneo de fin de año, con datos que no se pierden en un chat.</p>
          </div>
          <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {ORGANIZER_BENEFITS.map(({ Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <Icon className="mt-0.5 size-5 shrink-0 text-chart-1" aria-hidden />
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Jugadores */}
      <section className="border-b border-border bg-muted">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-chart-1">Para jugadores</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">Inscríbete y paga en un minuto</h2>
          </div>
          <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {PLAYER_BENEFITS.map(({ Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <Icon className="mt-0.5 size-5 shrink-0 text-chart-1" aria-hidden />
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Eventos */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Eventos disponibles</h2>
              <p className="mt-1 text-sm text-muted-foreground">Pichangas y torneos abiertos en Lima.</p>
            </div>
            <Link href="/events" className="inline-flex items-center gap-1 text-sm font-medium text-chart-1 hover:underline">
              Ver todos <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          {events.length > 0 ? (
            <ul className="mt-6 divide-y divide-border overflow-hidden rounded-lg border border-border">
              {events.map((event) => (
                <EventRow key={event.id} event={event} />
              ))}
            </ul>
          ) : (
            <EmptyState className="mt-6" title="Aún no hay eventos publicados" description="Sé el primero en organizar una pichanga." />
          )}
        </div>
      </section>

      {/* CTA */}
      <section>
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">¿Organizas la pichanga de tu grupo?</h2>
            <p className="mt-1 text-muted-foreground">Crea tu cuenta gratis y publica tu primer evento hoy.</p>
          </div>
          <div className="flex gap-3">
            <ButtonLink href={user ? "/dashboard/events/new" : "/register?next=/dashboard"} size="lg">
              Comenzar a organizar
            </ButtonLink>
            <ButtonLink href="/pricing" size="lg" variant="outline">
              Ver planes
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
