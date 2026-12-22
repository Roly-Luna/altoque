import { Plus, Trophy } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { listDeleted } from "@/server/deleted";
import { listTournaments, type TournamentListItem } from "@/server/tournaments";
import { ItemsBrowser, type BrowserItem } from "@/components/items-browser";
import { deletedItem } from "@/lib/browser-items";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";

const toItem = (t: TournamentListItem, ended: boolean): BrowserItem => {
  const done = ended || (t.matches > 0 && t.played === t.matches);
  return {
    id: t.id,
    href: `/panel/torneos/${t.id}`,
    reuse: done ? `/panel/torneos/nuevo?desde=${t.id}` : null,
    name: t.name,
    venue: t.venue,
    startsAt: t.starts_at.toISOString(),
    endsAt: t.ends_at.toISOString(),
    state: done ? "done" : "active",
    tags: !done && t.played > 0 ? [{ text: "En curso", tone: "ok" }] : [],
    progress: { value: t.played, max: t.matches, text: `${t.teams} equipos`, note: `${t.played} de ${t.matches} partidos jugados` },
  };
};

export default async function TournamentsPage() {
  const organizer = await requireOrganizer();
  const [{ upcoming, past }, deleted] = await Promise.all([listTournaments(organizer.id), listDeleted(organizer.id, "TOURNAMENT")]);
  const items = [...upcoming.map((t) => toItem(t, false)), ...past.map((t) => toItem(t, true)), ...deleted.map(deletedItem)];
  return (
    <div className="space-y-6">
      <PageHeader title="Torneos" text="Pones los equipos y tu reserva; el calendario y la tabla se arman solos.">
        <ButtonLink href="/panel/torneos/nuevo">
          <Plus className="size-5" aria-hidden /> Nuevo torneo
        </ButtonLink>
      </PageHeader>
      {items.length === 0 ? (
        <EmptyState icon={Trophy} tone="violet" title="Aún no tienes torneos" text="Crea uno con 2 a 16 equipos. Tus jugadores verán los resultados en vivo." />
      ) : (
        <ItemsBrowser items={items} noun="torneos" />
      )}
    </div>
  );
}
