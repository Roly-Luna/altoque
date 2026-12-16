import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Pencil, Repeat2 } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { getOwnedTournament, planFor } from "@/server/tournaments";
import { isAppError } from "@/server/errors";
import { absoluteUrl } from "@/server/url";
import { DeleteTournament } from "@/components/delete-tournament";
import { Fixture } from "@/components/fixture";
import { ShareButtons } from "@/components/share-buttons";
import { StandingsTable } from "@/components/standings-table";
import { TeamsManager } from "@/components/teams-manager";
import { ButtonLink } from "@/components/ui";
import { formatCourt, formatDay, formatTime, formatTimeRange } from "@/lib/format";
import { matchStart } from "@/lib/tournament";

export default async function TournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const organizer = await requireOrganizer();
  const detail = await getOwnedTournament(organizer.id, (await params).id).catch((e) => (isAppError(e) ? null : Promise.reject(e)));
  if (!detail) notFound();
  const { tournament: t, teams, matches } = detail;
  const plan = planFor(t, teams.length);
  const times = matches.map((_, i) => formatTime(matchStart(t.starts_at, i, plan.minutes, t.break_minutes)));
  const place = [t.venue, formatCourt(t.field_label, t.court_label)].filter(Boolean).join(" · ");
  const url = await absoluteUrl(`/t/${t.slug}`);
  const text = `🏆 ${t.name}\n${formatDay(t.starts_at)}, ${formatTimeRange(t.starts_at, t.ends_at)}\n📍 ${place}${t.maps_url ? `\n🗺️ ${t.maps_url}` : ""}\nPartidos y tabla en vivo 👉 ${url}`;

  return (
    <div className="space-y-6">
      <Link href="/panel/torneos" className="inline-flex items-center gap-1 text-sm text-muted-fg hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Torneos
      </Link>
      <header className="space-y-1">
        <h1 className="text-xl font-bold">{t.name}</h1>
        <p className="text-sm text-muted-fg">
          {formatDay(t.starts_at)} · {formatTimeRange(t.starts_at, t.ends_at)} · {place}
        </p>
        <p className="text-sm text-muted-fg">
          {t.legs === 1 ? "Solo ida" : "Ida y vuelta"} · {plan.matches} partidos de {plan.minutes} min · {t.break_minutes} min de descanso · cada equipo juega {plan.matchesPerTeam}
        </p>
      </header>
      <ShareButtons url={url} text={text} />
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={`/t/${t.slug}`} variant="outline" size="sm" target="_blank">
          <ExternalLink className="size-4" aria-hidden /> Ver página
        </ButtonLink>
        <ButtonLink href={`/panel/torneos/${t.id}/editar`} variant="outline" size="sm">
          <Pencil className="size-4" aria-hidden /> Editar fecha y formato
        </ButtonLink>
        <ButtonLink href={`/panel/torneos/nuevo?desde=${t.id}`} variant="outline" size="sm">
          <Repeat2 className="size-4" aria-hidden /> Reutilizar
        </ButtonLink>
        <DeleteTournament id={t.id} name={t.name} />
      </div>
      <section className="space-y-3">
        <h2 className="font-semibold">Tabla de posiciones</h2>
        <StandingsTable teams={teams} matches={matches} />
      </section>
      <section className="space-y-3">
        <h2 className="font-semibold">Partidos</h2>
        <Fixture matches={matches} teams={teams} times={times} showLegs={t.legs === 2} editable />
      </section>
      <TeamsManager tournamentId={t.id} teams={teams} hasResults={matches.some((m) => m.home_goals !== null)} />
    </div>
  );
}
