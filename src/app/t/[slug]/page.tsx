import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays, MapPin } from "lucide-react";
import { getPublicTournament, planFor } from "@/server/tournaments";
import { Fixture } from "@/components/fixture";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { StandingsTable } from "@/components/standings-table";
import { LiveBoard } from "@/components/live-board";
import { AutoRefresh } from "@/components/auto-refresh";
import { formatCourt, formatDay, formatTime, formatTimeRange, mapsLink } from "@/lib/format";
import { isTournamentDay, matchStart } from "@/lib/tournament";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const detail = await getPublicTournament((await params).slug);
  return { title: detail?.tournament.name ?? "Torneo no encontrado" };
}

export default async function PublicTournamentPage({ params }: Props) {
  const detail = await getPublicTournament((await params).slug);
  if (!detail) notFound();
  const { tournament: t, teams, matches } = detail;
  const { minutes } = planFor(t, teams.length);
  const startsAt = new Date(t.starts_at.getTime() + t.delay_minutes * 60_000);
  const times = matches.map((_, i) => formatTime(matchStart(startsAt, i, minutes, t.break_minutes)));
  // El día del torneo la página se actualiza sola: marcador en vivo y ¡GOL!
  const today = isTournamentDay(t);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 lg:py-10">
        <header className="pitch rounded-3xl p-6 sm:p-8">
          <p className="text-sm font-semibold text-lime">Torneo · {t.legs === 1 ? "solo ida" : "ida y vuelta"}</p>
          <h1 className="mt-1 text-4xl font-extrabold text-balance">{t.name}</h1>
          <p className="mt-4 flex items-center gap-2.5">
            <CalendarDays className="size-5 text-lime" aria-hidden /> {formatDay(t.starts_at)}, {formatTimeRange(t.starts_at, t.ends_at)}
          </p>
          <p className="mt-2 flex items-start gap-2.5">
            <MapPin className="mt-1 size-5 shrink-0 text-lime" aria-hidden />
            <span>
              {[t.venue, t.address, t.district, formatCourt(t.field_label, t.court_label)].filter(Boolean).join(" · ")}{" "}
              <a className="font-bold text-lime underline underline-offset-4" href={mapsLink(t)} target="_blank" rel="noreferrer">
                Ver en Google Maps
              </a>
            </span>
          </p>
        </header>
        {today && <AutoRefresh seconds={8} />}
        {today && <LiveBoard teams={teams} matches={matches} startsAt={t.starts_at.toISOString()} minutes={minutes} breakMinutes={t.break_minutes} delayMinutes={t.delay_minutes} />}
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className="min-w-0 space-y-3">
          <h2 className="text-xl font-bold">Tabla de posiciones</h2>
          <StandingsTable teams={teams} matches={matches} />
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-bold">Partidos de {minutes} minutos</h2>
          <Fixture matches={matches} teams={teams} times={times} showLegs={t.legs === 2} />
        </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
