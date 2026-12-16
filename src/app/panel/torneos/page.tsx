import Link from "next/link";
import { ChevronRight, Plus, Repeat2 } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { listTournaments, type TournamentListItem } from "@/server/tournaments";
import { ButtonLink, Card } from "@/components/ui";
import { formatShortDay, formatTimeRange } from "@/lib/format";

const summary = (t: TournamentListItem) => `${t.teams} equipos · ${t.legs === 1 ? "solo ida" : "ida y vuelta"} · ${t.played}/${t.matches} partidos jugados`;

export default async function TournamentsPage() {
  const organizer = await requireOrganizer();
  const { upcoming, past } = await listTournaments(organizer.id);
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold">Torneos</h1>
        <ButtonLink href="/panel/torneos/nuevo">
          <Plus className="size-4" aria-hidden /> Nuevo torneo
        </ButtonLink>
      </div>
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-fg">Próximos y en curso</h2>
        {upcoming.length === 0 && (
          <Card className="text-center text-sm text-muted-fg">Escribe los equipos y la hora de tu reserva: el calendario y la tabla se arman solos.</Card>
        )}
        {upcoming.map((t) => (
          <Link key={t.id} href={`/panel/torneos/${t.id}`} className="flex items-center gap-3 rounded-xl border p-4 transition hover:bg-muted">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{t.name}</p>
              <p className="text-sm text-muted-fg">
                {formatShortDay(t.starts_at)} · {formatTimeRange(t.starts_at, t.ends_at)} · {t.venue}
              </p>
              <p className="text-sm text-muted-fg">{summary(t)}</p>
            </div>
            <ChevronRight className="size-4 shrink-0 text-muted-fg" aria-hidden />
          </Link>
        ))}
      </section>
      {past.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-fg">Anteriores</h2>
          <ul className="divide-y rounded-xl border">
            {past.map((t) => (
              <li key={t.id} className="flex items-center gap-3 p-3">
                <Link href={`/panel/torneos/${t.id}`} className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{t.name}</p>
                  <p className="text-xs text-muted-fg">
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
