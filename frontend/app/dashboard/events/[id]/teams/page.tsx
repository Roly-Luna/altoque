import type { Metadata } from "next";
import { Alert } from "@/components/ui/feedback";
import { TeamBoard } from "@/components/dashboard/team-board";
import { requireOrganizer } from "@/lib/auth";
import { loadOwnedEvent } from "../load";
import { listTeams } from "@backend/modules/teams/team.service";

export const metadata: Metadata = { title: "Equipos" };
export const dynamic = "force-dynamic";

export default async function TeamsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { org } = await requireOrganizer(`/dashboard/events/${id}/teams`);
  await loadOwnedEvent(org, id);
  const { event, teams, unassigned } = await listTeams(org, id);
  const editable = !["FINISHED", "CANCELED"].includes(event.status);
  return (
    <div className="space-y-4">
      {!editable && <Alert tone="info" title="El evento está cerrado: los equipos son de solo lectura." />}
      <TeamBoard
        eventId={event.id}
        editable={editable}
        defaultCapacity={event.teamCapacity}
        configuredTeams={event.teamCount}
        teams={teams.map((t) => ({
          id: t.id,
          name: t.name,
          color: t.color,
          capacity: t.capacity,
          players: t.players.map((p) => ({ participantId: p.participant.id, name: p.participant.user.fullName, position: p.participant.user.profile?.position ?? null, status: p.participant.status })),
        }))}
        unassigned={unassigned.map((p) => ({ id: p.id, name: p.user.fullName, position: p.user.profile?.position ?? null, status: p.status }))}
      />
    </div>
  );
}
