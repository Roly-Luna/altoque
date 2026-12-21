import { notFound } from "next/navigation";
import { ExternalLink, Pencil, Repeat2 } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { getOwnedTournament, planFor } from "@/server/tournaments";
import { isAppError } from "@/server/errors";
import { absoluteUrl } from "@/server/url";
import { DeleteTournament } from "@/components/delete-tournament";
import { Fixture } from "@/components/fixture";
import { ShareButtons } from "@/components/share-buttons";
import { StandingsTable } from "@/components/standings-table";
import { TeamsManager } from "@/components/teams-manager";
import { LiveBoard } from "@/components/live-board";
import { ScheduleControls } from "@/components/schedule-controls";
import { ButtonLink, PageHeader } from "@/components/ui";
import { formatCourt, formatDay, formatTime, formatTimeRange } from "@/lib/format";
import { isTournamentDay, matchStart } from "@/lib/tournament";

export default async function TournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const organizer = await requireOrganizer();
  const detail = await getOwnedTournament(organizer.id, (await params).id).catch((e) => (isAppError(e) ? null : Promise.reject(e)));
  if (!detail) notFound();
  const { tournament: t, teams, matches } = detail;
  const plan = planFor(t, teams.length);
  const startsAt = new Date(t.starts_at.getTime() + t.delay_minutes * 60_000);
  const times = matches.map((_, i) => formatTime(matchStart(startsAt, i, plan.minutes, t.break_minutes)));
  const hasResults = matches.some((m) => m.home_goals !== null);
  const today = isTournamentDay(t);
  const place = [t.venue, formatCourt(t.field_label, t.court_label)].filter(Boolean).join(" · ");
  const url = await absoluteUrl(`/t/${t.slug}`);
  const text = `🏆 *${t.name}*\n\n🗓️ ${formatDay(t.starts_at)}\n🕖 ${formatTimeRange(t.starts_at, t.ends_at)}\n📍 ${place}${t.maps_url ? `\n🗺️ ${t.maps_url}` : ""}\n\nMarcador en vivo, partidos y tabla 👇\n${url}`;

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/panel/torneos", label: "Torneos" }}
        title={t.name}
        text={
          <>
            <p>
              {formatDay(t.starts_at)}, {formatTimeRange(t.starts_at, t.ends_at)} · {place}
            </p>
            <p>
              {t.legs === 1 ? "Solo ida" : "Ida y vuelta"}: {plan.matches} partidos de {plan.minutes} min, {t.break_minutes} min de descanso. Cada equipo juega {plan.matchesPerTeam}.
            </p>
          </>
        }
      />
      {today && <LiveBoard teams={teams} matches={matches} startsAt={t.starts_at.toISOString()} minutes={plan.minutes} breakMinutes={t.break_minutes} delayMinutes={t.delay_minutes} />}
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
      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-8">
      <section className="space-y-3">
        <h2 className="text-xl font-bold">Tabla de posiciones</h2>
        <StandingsTable teams={teams} matches={matches} />
      </section>
      <ScheduleControls tournamentId={t.id} delay={t.delay_minutes} hasResults={hasResults} />
      <TeamsManager tournamentId={t.id} teams={teams} hasResults={hasResults} />
      </div>
      <section className="min-w-0 space-y-3">
        <h2 className="text-xl font-bold">Partidos</h2>
        <p className="text-sm text-muted-fg">Pulsa «Empezar en vivo» y anota cada gol con «+ Gol»: todos lo ven al instante. Al final, «Terminar partido».</p>
        <Fixture matches={matches} teams={teams} times={times} showLegs={t.legs === 2} editable />
      </section>
      </div>
    </div>
  );
}
