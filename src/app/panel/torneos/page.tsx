import Link from "next/link";
import { Plus, Repeat2, Trophy } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { listTournaments, type TournamentListItem } from "@/server/tournaments";
import { TournamentsBrowser } from "@/components/tournaments-browser";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { formatShortDay } from "@/lib/format";

const summary = (t: TournamentListItem) => `${t.teams} equipos · ${t.legs === 1 ? "solo ida" : "ida y vuelta"} · ${t.played}/${t.matches} partidos jugados`;

export default async function TournamentsPage() {
  const organizer = await requireOrganizer();
  const { upcoming, past } = await listTournaments(organizer.id);
  return (
    <div className="space-y-8">
      <PageHeader title="Torneos" text="Pones los equipos y tu reserva; el calendario y la tabla se arman solos.">
        <ButtonLink href="/panel/torneos/nuevo">
          <Plus className="size-5" aria-hidden /> Nuevo torneo
        </ButtonLink>
      </PageHeader>
      <section className="space-y-4">
        <h2 className="text-xl font-bold">Próximos y en curso</h2>
        {upcoming.length === 0 ? (
          <EmptyState icon={Trophy} tone="violet" title="No tienes torneos próximos" text="Crea uno con 2 a 16 equipos. Tus jugadores verán los resultados en vivo." />
        ) : (
          <TournamentsBrowser
            items={upcoming.map((t) => ({
              id: t.id, name: t.name, venue: t.venue, startsAt: t.starts_at.toISOString(), endsAt: t.ends_at.toISOString(), createdAt: t.created_at.toISOString(),
              teams: t.teams, matches: t.matches, played: t.played,
            }))}
          />
        )}
      </section>
      {past.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">Anteriores</h2>
          <ul className="surface divide-y overflow-hidden">
            {past.map((t) => (
              <li key={t.id} className="flex items-center gap-3 p-3 pl-4 transition hover:bg-muted">
                <Link href={`/panel/torneos/${t.id}`} className="min-w-0 flex-1">
                  <p className="truncate font-bold">{t.name}</p>
                  <p className="text-sm text-muted-fg">
                    {formatShortDay(t.starts_at)} · {summary(t)}
                  </p>
                </Link>
                <ButtonLink href={`/panel/torneos/nuevo?desde=${t.id}`} variant="outline" size="sm">
                  <Repeat2 className="size-4" aria-hidden /> Reutilizar
                </ButtonLink>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
