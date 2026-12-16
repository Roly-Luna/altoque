import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { financeReport } from "@/server/finance";
import { IncomeChart } from "@/components/income-chart";
import { Card, StatusBadge, cn } from "@/components/ui";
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
      ? `${date === today ? "Hoy, " : ""}${formatDay(noon(date))}`
      : period === "semana"
        ? `${formatShortDay(noon(range.from))} – ${formatShortDay(noon(addDays(range.to, -1)))}`
        : monthName.format(noon(range.from));
  const href = (p: Period, d: string) => `/panel/finanzas?ver=${p}&fecha=${d}`;
  const arrow = "rounded-lg border p-2 hover:bg-muted";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">Finanzas</h1>
        <nav aria-label="Periodo" className="flex rounded-lg bg-muted p-1">
          {PERIODS.map((p) => (
            <Link
              key={p}
              href={href(p, date)}
              aria-current={p === period ? "page" : undefined}
              className={cn("rounded-md px-4 py-1 text-sm font-medium", p === period ? "bg-bg shadow-sm" : "text-muted-fg")}
            >
              {LABELS[p]}
            </Link>
          ))}
        </nav>
      </div>

      <div className="flex items-center justify-between gap-3">
        <Link href={href(period, range.previous)} aria-label="Anterior" className={arrow}>
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
        <div className="text-center">
          <p className="font-semibold first-letter:uppercase">{title}</p>
          {!(today >= range.from && today < range.to) && (
            <Link href={href(period, today)} className="text-sm text-primary underline">
              Volver a hoy
            </Link>
          )}
        </div>
        <Link href={href(period, range.next)} aria-label="Siguiente" className={arrow}>
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>

      <section aria-label="Totales" className="space-y-2">
        <Card>
          <p className="text-sm text-muted-fg">Cobrado</p>
          <p className="text-3xl font-bold wrap-anywhere">{formatMoney(totals.collected)}</p>
          <p className="mt-1 text-sm text-muted-fg">
            Yape {formatMoney(totals.yape)} · Plin {formatMoney(totals.plin)}
          </p>
        </Card>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {[
            ["Por validar", formatMoney(totals.pending)],
            ["Jugadores", totals.players],
            ["Eventos", events.length],
          ].map(([label, value]) => (
            <Card key={label} className="p-3 max-sm:first:col-span-2">
              <p className="text-lg font-bold wrap-anywhere">{value}</p>
              <p className="text-xs text-muted-fg">{label}</p>
            </Card>
          ))}
        </div>
      </section>

      {period !== "dia" && totals.collected > 0 && <IncomeChart key={range.from + period} days={days} />}

      <section className="space-y-2">
        <h2 className="font-semibold">Por evento</h2>
        {events.length === 0 ? (
          <Card className="text-center text-sm text-muted-fg">No hay eventos en estas fechas.</Card>
        ) : (
          <ul className="divide-y rounded-xl border">
            {events.map((e) => (
              <li key={e.id} className={cn("relative flex flex-col gap-2 p-3 sm:flex-row sm:items-center", !e.archived && "hover:bg-muted")}>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold tabular">
                      {period !== "dia" && `${formatShortDay(e.starts_at)} · `}
                      {formatTimeRange(e.starts_at, e.ends_at)}
                    </p>
                    <p className="truncate text-sm">
                      {e.archived ? e.name : (
                        <Link href={`/panel/eventos/${e.id}`} className="after:absolute after:inset-0">{e.name}</Link>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-fg">
                      {[e.venue, formatCourt(e.field_label, e.court_label), `${e.players}/${e.capacity} jugadores pagados`].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="shrink-0 sm:text-right">
                    <p className="font-semibold tabular">{formatMoney(e.yape_cents + e.plin_cents)}</p>
                    {e.archived && <p className="text-xs text-muted-fg">Yape {formatMoney(e.yape_cents)} · Plin {formatMoney(e.plin_cents)}</p>}
                    {e.pending_cents > 0 && <p className="text-xs text-warn">+{formatMoney(e.pending_cents)} por validar</p>}
                    {e.status === "CANCELED" && <StatusBadge status="CANCELED" />}
                  </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="text-xs text-muted-fg">Cuenta los pagos aprobados, según la fecha del partido.</p>
    </div>
  );
}
