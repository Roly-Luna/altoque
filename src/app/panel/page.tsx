import Link from "next/link";
import { ChevronRight, Plus, Repeat2 } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { listEvents, type EventWithStats } from "@/server/events";
import { archiveOldEvents } from "@/server/archive";
import { financeReport, pendingReviews } from "@/server/finance";
import { ButtonLink, Card, Progress, StatusBadge } from "@/components/ui";
import { formatMoney, formatShortDay, formatTimeRange, toLimaParts } from "@/lib/format";

export default async function PanelHome() {
  const organizer = await requireOrganizer();
  await archiveOldEvents(organizer.id).catch(() => console.error("No se pudo archivar el lote de partidos"));
  const [{ upcoming, past }, { totals }, reviews] = await Promise.all([
    listEvents(organizer.id),
    financeReport(organizer.id, "mes", toLimaParts(new Date()).date),
    pendingReviews(organizer.id),
  ]);
  const pending = reviews.reduce((sum, e) => sum + e.pending, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold wrap-anywhere sm:text-2xl">Hola, {organizer.name.split(" ")[0]}</h1>
        <ButtonLink href="/panel/eventos/nuevo">
          <Plus className="size-4" aria-hidden /> Nuevo evento
        </ButtonLink>
      </div>

      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Link href="/panel/finanzas?ver=mes" className="col-span-2 rounded-xl bg-primary p-4 text-white sm:col-span-1">
          <p className="text-2xl font-bold tabular wrap-anywhere">{formatMoney(totals.collected)}</p>
          <p className="text-sm">Cobrado este mes · Ver finanzas →</p>
        </Link>
        <Stat label="Jugadores pagados este mes" value={String(totals.players)} />
        <Stat label="Pagos por validar" value={String(pending)} highlight={pending > 0} />
      </section>

      {pending > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Pagos por validar</h2>
          <ul className="divide-y rounded-xl border">
            {reviews.map((e) => (
              <li key={e.id}>
                <Link href={`/panel/eventos/${e.id}`} className="flex items-center gap-3 p-3 text-sm hover:bg-muted">
                  <span className="min-w-0 flex-1 truncate">{formatShortDay(e.starts_at)} · {e.name}</span>
                  <span className="font-semibold text-warn">Revisar ({e.pending})</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-muted-fg">Próximos</h2>
        {upcoming.length === 0 ? (
          <Card className="text-center text-sm text-muted-fg">
            No tienes eventos próximos.{" "}
            {past.length > 0 ? "Reutiliza uno de abajo para crearlo en segundos." : "Crea el primero y comparte el link por WhatsApp."}
          </Card>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {upcoming.map((e) => <EventCard key={e.id} event={e} />)}
          </div>
        )}
      </section>

      {past.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-fg">Anteriores</h2>
          <ul className="divide-y rounded-xl border">
            {past.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-3 p-3">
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
      <p className="text-xs text-muted-fg">
        A los 7 días de terminar cada partido sin pagos pendientes, se eliminan las inscripciones y capturas.
        Solo queda el resumen en <Link href="/panel/finanzas?ver=mes" className="underline">Finanzas</Link>.
      </p>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${highlight ? "border-warn/40 bg-warn-soft" : ""}`}>
      <p className="text-2xl font-bold tabular">{value}</p>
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
          <p className="text-sm text-muted-fg wrap-anywhere">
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
