import Link from "next/link";
import { Banknote, CalendarDays, CalendarX2, ChevronLeft, ChevronRight, Hourglass, Users } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { financeReport } from "@/server/finance";
import { IncomeChart } from "@/components/income-chart";
import { EmptyState, PageHeader, Stat, StatusBadge, cn } from "@/components/ui";
import { addDays, formatCourt, formatDay, formatMoney, formatShortDay, formatTimeRange, limaDateTime, TIME_ZONE, toLimaParts } from "@/lib/format";
import { PERIODS, type Period } from "@/lib/validators";

const LABELS: Record<Period, string> = { dia: "Día", semana: "Semana", mes: "Mes" };
const monthName = new Intl.DateTimeFormat("es-PE", { timeZone: TIME_ZONE, month: "long", year: "numeric" });

function isDate(value: unknown): value is string {
  return typeof value === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ ver?: string; fecha?: string }> }) {
  const organizer = await requireOrganizer();
  const { ver, fecha } = await searchParams;
  const period = PERIODS.find((p) => p === ver) ?? "dia";
  const today = toLimaParts(new Date()).date;
  const date = isDate(fecha) ? fecha : today;
  const { range, events, days, totals } = await financeReport(organizer.id, period, date);

  const noon = (d: string) => limaDateTime(d, "12:00");
  const title =
    period === "dia"
      ? `${date === today ? "Hoy, " : ""}${date === today ? formatDay(noon(date)).toLowerCase() : formatDay(noon(date))}`
      : period === "semana"
        ? `${formatShortDay(noon(range.from))} – ${formatShortDay(noon(addDays(range.to, -1)))}`
        : monthName.format(noon(range.from));
  const href = (p: Period, d: string) => `/panel/finanzas?ver=${p}&fecha=${d}`;
  const arrow = "surface surface-link inline-flex size-11 items-center justify-center";

  const share = (cents: number) => (totals.collected > 0 ? (cents / totals.collected) * 100 : 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Finanzas" text="Pagos aprobados, según la fecha del partido.">
        <nav aria-label="Periodo" className="flex rounded-full bg-muted p-1">
          {PERIODS.map((p) => (
            <Link
              key={p}
              href={href(p, date)}
              aria-current={p === period ? "page" : undefined}
              className={cn("rounded-full px-5 py-2 text-sm font-bold transition", p === period ? "bg-card shadow-card" : "text-muted-fg hover:text-fg")}
            >
              {LABELS[p]}
            </Link>
          ))}
        </nav>
      </PageHeader>

      <div className="flex items-center justify-between gap-3">
        <Link href={href(period, range.previous)} aria-label="Anterior" className={arrow}>
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
        <div className="text-center">
          <p className="font-display text-xl font-bold first-letter:uppercase">{title}</p>
          {!(today >= range.from && today < range.to) && (
            <Link href={href(period, today)} className="text-sm font-semibold text-primary underline">
              Volver a hoy
            </Link>
          )}
        </div>
        <Link href={href(period, range.next)} aria-label="Siguiente" className={arrow}>
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="space-y-4">
          <section aria-label="Totales" className="space-y-4">
            <div className="pitch rounded-3xl p-6">
              <p className="flex items-center gap-2 font-semibold text-white/90">
                <Banknote className="size-5" aria-hidden /> Cobrado
              </p>
              <p className="font-display mt-1 text-5xl font-extrabold tabular">{formatMoney(totals.collected)}</p>
              {totals.collected > 0 && (
                <div className="mt-5 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
                  {totals.yape > 0 && <span className="bg-lime" style={{ width: `${share(totals.yape)}%` }} />}
                  {totals.plin > 0 && <span className="bg-[#8fdcff]" style={{ width: `${share(totals.plin)}%` }} />}
                  {totals.direct > 0 && <span className="flex-1 bg-white/70" />}
                </div>
              )}
              <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold tabular">
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-lime" aria-hidden /> Yape {formatMoney(totals.yape)}
                </span>
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-[#8fdcff]" aria-hidden /> Plin {formatMoney(totals.plin)}
                </span>
                {totals.direct > 0 && (
                  <span className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full bg-white/70" aria-hidden /> Directo {formatMoney(totals.direct)}
                  </span>
                )}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <Stat icon={Hourglass} label="Por validar" value={formatMoney(totals.pending)} tone="sun" className="sm:flex-col sm:items-start sm:p-4" />
              <Stat icon={Users} label="Jugadores" value={totals.players} className="sm:flex-col sm:items-start sm:p-4" />
              <Stat icon={CalendarDays} label="Eventos" value={events.length} tone="sky" className="sm:flex-col sm:items-start sm:p-4" />
            </div>
          </section>
          {period !== "dia" && totals.collected > 0 && <IncomeChart key={range.from + period} days={days} />}
        </div>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">Por evento</h2>
          {events.length === 0 ? (
            <EmptyState icon={CalendarX2} tone="sky" title="Sin eventos en estas fechas" text="Cambia de fecha con las flechas o mira la semana completa." />
          ) : (
            <ul className="surface divide-y overflow-hidden">
              {events.map((e) => (
                <li key={e.id}>
                  <Link href={`/panel/eventos/${e.id}`} className="flex items-center gap-3 p-4 transition hover:bg-muted">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold tabular text-primary">
                        {period !== "dia" && `${formatShortDay(e.starts_at)} · `}
                        {formatTimeRange(e.starts_at, e.ends_at)}
                      </p>
                      <p className="truncate font-bold">{e.name}</p>
                      <p className="truncate text-sm text-muted-fg">
                        {[e.venue, formatCourt(e.field_label, e.court_label), `${e.players}/${e.capacity} pagados`].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-display text-lg font-extrabold tabular">{formatMoney(e.yape_cents + e.plin_cents + e.direct_cents)}</p>
                      {e.pending_cents > 0 && <p className="text-xs font-semibold text-warn">+{formatMoney(e.pending_cents)} por validar</p>}
                      {e.status === "CANCELED" && <StatusBadge status="CANCELED" />}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
