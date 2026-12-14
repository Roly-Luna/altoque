import type { Metadata } from "next";
import { Alert, Section } from "@/components/ui/feedback";
import { MatchManager } from "@/components/dashboard/match-manager";
import { StandingsTable } from "@/components/events/event-results";
import { requireOrganizer } from "@/lib/auth";
import { loadOwnedEvent } from "../load";
import { listMatches } from "@backend/modules/matches/match.service";

export const metadata: Metadata = { title: "Partidos" };
export const dynamic = "force-dynamic";

export default async function MatchesAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { org } = await requireOrganizer(`/dashboard/events/${id}/matches`);
  await loadOwnedEvent(org, id);
  const { event, teams, matches, participants, standings, topScorers } = await listMatches(org, id);
  const editable = !["DRAFT", "CANCELED"].includes(event.status);
  const anyPlayed = matches.some((m) => m.status === "FINISHED");
  return (
    <div className="grid gap-8 xl:grid-cols-[1.5fr_1fr]">
      <Section title="Partidos y resultados" description="El marcador se calcula a partir de los goles registrados.">
        {event.status === "DRAFT" && <Alert tone="info" title="Publica el evento para programar partidos." />}
        <MatchManager
          eventId={event.id}
          eventStart={event.startsAt}
          editable={editable}
          teams={teams}
          players={participants.map((p) => ({ id: p.id, name: p.user.fullName, teamId: p.teamPlayer?.teamId ?? null }))}
          matches={matches.map((m) => ({
            id: m.id,
            round: m.round,
            field: m.field,
            scheduledAt: m.scheduledAt,
            status: m.status,
            homeScore: m.homeScore,
            awayScore: m.awayScore,
            homeTeam: m.homeTeam,
            awayTeam: m.awayTeam,
            goals: m.goals.map((g) => ({ id: g.id, teamId: g.teamId, minute: g.minute, isOwnGoal: g.isOwnGoal, scorerName: g.scorer?.user.fullName ?? null })),
          }))}
        />
      </Section>
      <div className="space-y-8">
        <Section title="Tabla de posiciones" description={event.format === "TOURNAMENT" ? "Visible en la página pública." : "Referencial (el formato pichanga no la publica)."}>
          {anyPlayed ? <StandingsTable rows={standings} /> : <p className="text-sm text-muted-foreground">Se calculará cuando finalice el primer partido.</p>}
        </Section>
        <Section title="Goleadores">
          {topScorers.length > 0 ? (
            <ol className="divide-y divide-border rounded-lg border border-border text-sm">
              {topScorers.map((s, i) => (
                <li key={`${s.name}-${i}`} className="flex items-center gap-3 px-4 py-2">
                  <span className="tabular w-5 text-muted-foreground">{i + 1}</span>
                  <span className="flex-1">{s.name}</span>
                  <span className="text-xs text-muted-foreground">{s.team}</span>
                  <span className="tabular w-6 text-right font-semibold">{s.goals}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">Registra goles con goleador para ver el ranking.</p>
          )}
        </Section>
      </div>
    </div>
  );
}
