import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Navigation } from "lucide-react";
import { getPublicTournament, liveSnapshot, planFor } from "@/server/tournaments";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { TournamentLive } from "@/components/tournament-live";
import { InfoGrid } from "@/components/ui";
import { formatDay, mapsLink } from "@/lib/format";
import { tournamentInfo } from "@/lib/tournament-info";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const detail = await getPublicTournament((await params).slug);
  if (!detail) return { title: "Torneo finalizado" };
  const { tournament: t, teams } = detail;
  return { title: t.name, description: `Torneo de ${teams.length} equipos · ${formatDay(t.starts_at)} · ${t.venue}` };
}

export default async function PublicTournamentPage({ params }: Props) {
  const detail = await getPublicTournament((await params).slug);
  if (!detail) notFound();
  const { tournament: t } = detail;
  const plan = planFor(t, detail.teams.length);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 lg:py-10">
        <header className="space-y-4">
          <div className="pitch rounded-3xl p-6 sm:p-8">
            <p className="text-sm font-semibold text-lime">🏆 Torneo de {detail.teams.length} equipos{t.ends_at <= new Date() && " · Finalizado"}</p>
            <h1 className="mt-1 text-4xl font-extrabold text-balance">{t.name}</h1>
            <a className="mt-4 inline-flex items-center gap-2 font-bold text-lime underline underline-offset-4" data-track="abrir_maps" href={mapsLink(t)} target="_blank" rel="noreferrer">
              <Navigation className="size-5" aria-hidden /> Cómo llegar
            </a>
          </div>
        </header>
        <TournamentLive
          slug={t.slug}
          name={t.name}
          initial={liveSnapshot(detail)}
          startsAt={t.starts_at.toISOString()}
          endsAt={t.ends_at.toISOString()}
          breakMinutes={t.break_minutes}
          showLegs={t.legs === 2}
        >
          <InfoGrid items={tournamentInfo(t, plan)} />
        </TournamentLive>
      </main>
      <SiteFooter />
    </>
  );
}
