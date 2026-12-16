import { notFound } from "next/navigation";
import { requireOrganizer } from "@/server/session";
import { getOwnedTournament } from "@/server/tournaments";
import { isAppError } from "@/server/errors";
import { TournamentForm } from "@/components/tournament-form";
import { PageHeader } from "@/components/ui";
import { tournamentToForm } from "../../to-form";

export default async function EditTournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const organizer = await requireOrganizer();
  const detail = await getOwnedTournament(organizer.id, (await params).id).catch((e) => (isAppError(e) ? null : Promise.reject(e)));
  if (!detail) notFound();
  const { tournament, teams } = detail;
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader back={{ href: `/panel/torneos/${tournament.id}`, label: "Volver" }} title="Editar torneo" />
      <TournamentForm tournamentId={tournament.id} teamCount={teams.length} initial={tournamentToForm(tournament)} />
    </div>
  );
}
