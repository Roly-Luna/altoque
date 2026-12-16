import Link from "next/link";
import { Plus, Repeat2, Trophy } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { listTournaments, type TournamentListItem } from "@/server/tournaments";
import { DateTile } from "@/components/event-row";
import { ButtonLink, EmptyState, PageHeader, Progress } from "@/components/ui";
import { formatShortDay, formatTimeRange } from "@/lib/format";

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
          <ul className="stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {upcoming.map((t) => (
              <li key={t.id}>
                <Link href={`/panel/torneos/${t.id}`} className="surface surface-link flex h-full flex-col gap-4 p-4">
                  <div className="flex gap-4">
                    <DateTile date={t.starts_at} />
                    <div className="min-w-0 flex-1">
                      <p className="font-display truncate text-lg font-bold">{t.name}</p>
                      <p className="text-sm text-muted-fg">{formatTimeRange(t.starts_at, t.ends_at)}</p>
                      <p className="truncate text-sm text-muted-fg">{t.venue}</p>
                    </div>
                  </div>
                  <div className="mt-auto space-y-2">
                    <p className="flex justify-between text-sm">
                      <span className="font-bold">{t.teams} equipos</span>
                      <span className="text-muted-fg">
                        {t.played} de {t.matches} partidos jugados
                      </span>
                    </p>
                    <Progress value={t.played} max={t.matches} label={`${t.played} de ${t.matches} partidos jugados`} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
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
