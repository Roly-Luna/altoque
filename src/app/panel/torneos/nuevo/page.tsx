import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { getOwnedTournament, type TournamentRow } from "@/server/tournaments";
import { isAppError } from "@/server/errors";
import { TournamentForm, type TournamentFormValues } from "@/components/tournament-form";
import { Alert } from "@/components/ui";
import { nextWeeklyDate } from "@/lib/format";
import { tournamentToForm } from "../to-form";

const EMPTY: TournamentFormValues = {
  name: "", venue: "", address: "", district: "", mapsUrl: "", fieldLabel: "", courtLabel: "",
  date: "", startTime: "19:00", endTime: "21:00", legs: 1, matchMinutes: "", breakMinutes: "1", teams: ["", "", ""],
};

export default async function NewTournamentPage({ searchParams }: { searchParams: Promise<{ desde?: string }> }) {
  const organizer = await requireOrganizer();
  const { desde } = await searchParams;
  const source = desde ? await getOwnedTournament(organizer.id, desde).catch((e) => (isAppError(e) ? null : Promise.reject(e))) : null;
  const reuse = (t: TournamentRow, teams: string[]): TournamentFormValues => ({ ...tournamentToForm(t), date: nextWeeklyDate(t.starts_at), teams });
  const initial = source ? reuse(source.tournament, source.teams.map((t) => t.name)) : EMPTY;

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <Link href="/panel/torneos" className="inline-flex items-center gap-1 text-sm text-muted-fg hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Torneos
      </Link>
      <h1 className="text-xl font-bold">{source ? "Reutilizar torneo" : "Nuevo torneo"}</h1>
      {source && <Alert>Copiamos los equipos y el formato de «{source.tournament.name}». Revisa la fecha y listo.</Alert>}
      <TournamentForm initial={initial} />
    </div>
  );
}
