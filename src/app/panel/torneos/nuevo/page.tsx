import { requireOrganizer } from "@/server/session";
import { getOwnedTournament, type TournamentRow } from "@/server/tournaments";
import { isAppError } from "@/server/errors";
import { TournamentForm, type TournamentFormValues } from "@/components/tournament-form";
import { Alert, PageHeader } from "@/components/ui";
import { emptyTeam, savedLogo, type TeamDraft } from "@/lib/team-draft";
import { nextWeeklyDate } from "@/lib/format";
import { tournamentToForm } from "../to-form";

const EMPTY: TournamentFormValues = {
  name: "", venue: "", address: "", district: "", mapsUrl: "", fieldLabel: "", courtLabel: "",
  date: "", startTime: "19:00", endTime: "21:00", legs: 1, matchMinutes: "", breakMinutes: "1", teams: [],
};

export default async function NewTournamentPage({ searchParams }: { searchParams: Promise<{ desde?: string }> }) {
  const organizer = await requireOrganizer();
  const { desde } = await searchParams;
  const source = desde ? await getOwnedTournament(organizer.id, desde).catch((e) => (isAppError(e) ? null : Promise.reject(e))) : null;
  const reuse = (t: TournamentRow, teams: TeamDraft[]): TournamentFormValues => ({ ...tournamentToForm(t), date: nextWeeklyDate(t.starts_at), teams });
  const initial = source ? reuse(source.tournament, source.teams.map((t) => ({ name: t.name, logo: null, saved: savedLogo(t) }))) : { ...EMPTY, teams: [emptyTeam(), emptyTeam(), emptyTeam()] };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader back={{ href: "/panel/torneos", label: "Torneos" }} title={source ? "Reutilizar torneo" : "Nuevo torneo"} />
      {source && <Alert>{`Copiamos los equipos, sus logos y el formato de «${source.tournament.name}». **Revisa la fecha** y listo.`}</Alert>}
      <TournamentForm initial={initial} />
    </div>
  );
}
