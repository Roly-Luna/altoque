import Link from "next/link";
import { ChevronRight, Plus, Repeat2 } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { listEvents, monthSummary, type EventWithStats } from "@/server/events";
import { purgeOldReceipts } from "@/server/registrations";
import { ButtonLink, Card, Progress, StatusBadge } from "@/components/ui";
import { formatMoney, formatShortDay, formatTimeRange } from "@/lib/format";

export default async function PanelHome() {
  const organizer = await requireOrganizer();
  // Limpieza perezosa: libera espacio de la BD sin tareas programadas.
  await purgeOldReceipts(organizer.id).catch(() => 0);
  const [{ upcoming, past }, month] = await Promise.all([listEvents(organizer.id), monthSummary(organizer.id)]);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold">Hola, {organizer.name.split(" ")[0]}</h1>
        <ButtonLink href="/panel/eventos/nuevo">
          <Plus className="size-4" aria-hidden /> Nuevo evento
        </ButtonLink>
      </div>

      <section aria-label="Resumen del mes" className="grid grid-cols-3 gap-2">
        <Stat label="Cobrado este mes" value={formatMoney(month.approved_cents)} />
        <Stat label="Jugadores pagados" value={String(month.spots)} />
        <Stat label="Por validar" value={String(month.pending)} highlight={month.pending > 0} />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-fg">Próximos</h2>
        {upcoming.length === 0 ? (
          <Card className="text-center text-sm text-muted-fg">
            No tienes eventos próximos.{" "}
            {past.length > 0 ? "Reutiliza uno de abajo para crearlo en segundos." : "Crea el primero y comparte el link por WhatsApp."}
          </Card>
        ) : (
          upcoming.map((e) => <EventCard key={e.id} event={e} />)
        )}
      </section>

      {past.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-fg">Anteriores</h2>
          <ul className="divide-y rounded-xl border">
            {past.map((e) => (
              <li key={e.id} className="flex items-center gap-3 p-3">
                <Link href={`/panel/eventos/${e.id}`} className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{e.name}</p>
                  <p className="text-xs text-muted-fg">
                    {formatShortDay(e.starts_at)} · {e.taken}/{e.capacity} · {formatMoney(e.approved_cents)}
                  </p>
                </Link>
                <ButtonLink href={`/panel/eventos/nuevo?desde=${e.id}`} variant="outline" size="sm">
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

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl border p-3 ${highlight ? "border-warn/40 bg-warn-soft" : ""}`}>
      <p className="text-lg font-bold tabular">{value}</p>
      <p className="text-xs text-muted-fg">{label}</p>
    </div>
  );
}

function EventCard({ event: e }: { event: EventWithStats }) {
  return (
    <Link href={`/panel/eventos/${e.id}`} className="block rounded-xl border p-4 transition hover:border-border-strong hover:bg-muted/50">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{e.name}</p>
          <p className="text-sm text-muted-fg">
            {formatShortDay(e.starts_at)} · {formatTimeRange(e.starts_at, e.ends_at)} · {e.venue}
          </p>
        </div>
        <ChevronRight className="mt-1 size-4 shrink-0 text-muted-fg" aria-hidden />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="flex-1">
          <Progress value={e.taken} max={e.capacity} label={`${e.taken} de ${e.capacity} cupos`} />
        </div>
        <span className="text-sm font-medium tabular">
          {e.taken}/{e.capacity}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {e.status !== "OPEN" && <StatusBadge status={e.status} />}
        {e.pending_count > 0 && (
          <span className="rounded-full bg-warn-soft px-2 py-0.5 text-xs font-semibold text-warn">{e.pending_count} por validar</span>
        )}
        <span className="ml-auto text-sm text-muted-fg">{formatMoney(e.approved_cents)} cobrado</span>
      </div>
    </Link>
  );
}
