import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { getOwnedTournament } from "@/server/tournaments";
import { isAppError } from "@/server/errors";
import { TournamentForm } from "@/components/tournament-form";
import { tournamentToForm } from "../../to-form";

export default async function EditTournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const organizer = await requireOrganizer();
  const detail = await getOwnedTournament(organizer.id, (await params).id).catch((e) => (isAppError(e) ? null : Promise.reject(e)));
  if (!detail) notFound();
  const { tournament, teams } = detail;
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <Link href={`/panel/torneos/${tournament.id}`} className="inline-flex items-center gap-1 text-sm text-muted-fg hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Volver
      </Link>
      <h1 className="text-xl font-bold">Editar torneo</h1>
      <TournamentForm tournamentId={tournament.id} teamCount={teams.length} initial={tournamentToForm(tournament)} />
    </div>
  );
}
