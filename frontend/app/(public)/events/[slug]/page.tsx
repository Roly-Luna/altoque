import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays, Clock, MapPin, Shirt, Ticket, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { EventStatusBadge } from "@/components/ui/badge";
import { EmptyState, Section } from "@/components/ui/feedback";
import { CapacityBar } from "@/components/events/capacity-bar";
import { RegisterPanel } from "@/components/events/register-panel";
import { ShareButtons } from "@/components/events/share-buttons";
import { MatchList, StandingsTable, TeamSwatch } from "@/components/events/event-results";
import { getPublicEvent } from "@backend/modules/events/public.service";
import { isAppError } from "@backend/utils/errors";
import { formatLongDate, formatMoney, formatTimeRange } from "@shared/format";
import { formatLabel, modalityLabel } from "@shared/labels";

export const dynamic = "force-dynamic";

async function load(slug: string, viewerId?: string) {
  try {
    return await getPublicEvent(slug, viewerId);
  } catch (error) {
    if (isAppError(error) && error.code === "NOT_FOUND") notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  try {
    const event = await getPublicEvent(slug);
    return {
      title: event.name,
      description: `${formatLongDate(event.startsAt)} · ${event.venue}. ${event.priceCents === 0 ? "Gratis" : formatMoney(event.priceCents)}. Organiza ${event.organizerName}.`,
    };
  } catch {
    return { title: "Evento" };
  }
}

export default async function PublicEventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const event = await load(slug, user?.id);
  const played = event.matches.some((m) => m.status === "FINISHED" || m.status === "IN_PROGRESS");

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-8">
          <header className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <EventStatusBadge status={event.status} />
              <span>{modalityLabel[event.modality]} · {formatLabel[event.format]}</span>
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-balance">{event.name}</h1>
            <p className="text-muted-foreground">Organiza <span className="font-medium text-foreground">{event.organizerName}</span></p>
          </header>

          {event.hasImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/media/events/${event.id}`} alt={`Imagen de ${event.name}`} className="aspect-[2/1] w-full rounded-lg border border-border object-cover" />
          )}

          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              { Icon: CalendarDays, label: "Fecha", value: formatLongDate(event.startsAt) },
              { Icon: Clock, label: "Horario", value: formatTimeRange(event.startsAt, event.endsAt) },
              { Icon: MapPin, label: "Ubicación", value: `${event.venue} — ${event.address}${event.district ? `, ${event.district}` : ""}` },
              { Icon: Ticket, label: "Precio", value: event.priceCents === 0 ? "Gratis" : `${formatMoney(event.priceCents)} por jugador` },
            ].map(({ Icon, label, value }) => (
              <div key={label} className="flex gap-3">
                <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                  <dd className="text-sm font-medium first-letter:uppercase">{value}</dd>
                </div>
              </div>
            ))}
          </dl>

          {event.description && (
            <Section title="Descripción">
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{event.description}</p>
            </Section>
          )}

          {event.teams.length > 0 && (
            <Section title="Equipos">
              <ul className="grid gap-3 sm:grid-cols-2">
                {event.teams.map((team) => (
                  <li key={team.id} className="rounded-lg border border-border p-4">
                    <p className="flex items-center gap-2 font-medium">
                      <TeamSwatch color={team.color} />
                      {team.name}
                      <span className="tabular ml-auto text-xs font-normal text-muted-foreground">{team.players.length}/{team.capacity}</span>
                    </p>
                    {team.players.length > 0 ? (
                      <p className="mt-2 text-sm text-muted-foreground">{team.players.join(", ")}</p>
                    ) : (
                      <p className="mt-2 text-sm text-muted-foreground">Equipo por armar.</p>
                    )}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {event.standings && played && (
            <Section title="Tabla de posiciones">
              <StandingsTable rows={event.standings} />
            </Section>
          )}

          {event.matches.length > 0 ? (
            <Section title={played ? "Fixture y resultados" : "Fixture"}>
              <MatchList matches={event.matches} />
            </Section>
          ) : event.teams.length > 0 ? (
            <EmptyState icon={<Shirt />} title="Fixture por publicar" description="El organizador todavía no programa los partidos." />
          ) : null}

          {event.topScorers.length > 0 && (
            <Section title="Goleadores">
              <ol className="divide-y divide-border rounded-lg border border-border text-sm">
                {event.topScorers.map((s, i) => (
                  <li key={`${s.name}-${i}`} className="flex items-center gap-3 px-4 py-2">
                    <span className="tabular w-5 text-muted-foreground">{i + 1}</span>
                    <span className="flex-1 font-medium">{s.name}</span>
                    <span className="text-muted-foreground">{s.team}</span>
                    <span className="tabular w-8 text-right font-semibold">{s.goals}</span>
                  </li>
                ))}
              </ol>
            </Section>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="space-y-5 rounded-lg border border-border p-5">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Inscripción</p>
                <p className="tabular text-2xl font-semibold">{event.priceCents === 0 ? "Gratis" : formatMoney(event.priceCents)}</p>
              </div>
              <p className="flex items-center gap-1 text-sm text-muted-foreground">
                <Users className="size-4" aria-hidden />
                <span className="tabular">{event.available}</span> cupos libres
              </p>
            </div>
            <CapacityBar taken={event.occupied} max={event.maxParticipants} />
            <RegisterPanel
              slug={event.slug}
              signedIn={!!user}
              priceCents={event.priceCents}
              reservationMinutes={event.reservationMinutes}
              available={event.available}
              registrationOpen={event.registrationOpen}
              status={event.status}
              waitingCount={event.waitingCount}
              viewer={event.viewer}
            />
            <div className="border-t border-border pt-4">
              <p className="mb-2 text-xs font-medium text-muted-foreground">Invita a tu grupo</p>
              <ShareButtons
                compact
                slug={event.slug}
                name={event.name}
                startsAt={event.startsAt}
                endsAt={event.endsAt}
                venue={event.venue}
                district={event.district}
                priceCents={event.priceCents}
                available={event.available}
              />
            </div>
            {event.priceCents > 0 && (
              <p className="text-xs text-muted-foreground">
                El pago se hace por Yape o Plin directamente al organizador, quien valida tu comprobante manualmente.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
