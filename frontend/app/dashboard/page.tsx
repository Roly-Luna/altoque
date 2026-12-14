import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarPlus, Copy, Receipt, Wallet } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EventStatusBadge, MatchBadge } from "@/components/ui/badge";
import { Alert, EmptyState, PageHeader, Panel, Section, Stat } from "@/components/ui/feedback";
import { MonthlyBarChart } from "@/components/dashboard/monthly-chart";
import { TeamSwatch } from "@/components/events/event-results";
import { requireOrganizer } from "@/lib/auth";
import { getDashboardSummary } from "@backend/modules/organizers/dashboard.service";
import { formatDate, formatDateTime, formatMoney } from "@shared/format";

export const metadata: Metadata = { title: "Panel del organizador" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { user, org } = await requireOrganizer();
  const s = await getDashboardSummary(org);
  return (
    <div className="space-y-8">
      <PageHeader
        title={`Hola, ${user.fullName.split(" ")[0]}`}
        description={org.organizerName}
        actions={<ButtonLink href="/dashboard/events/new" icon={<CalendarPlus className="size-4" />}>Nuevo evento</ButtonLink>}
      />

      {!s.hasPaymentMethods && (
        <Alert tone="warning" title="Configura tu Yape o Plin" action={<ButtonLink href="/dashboard/payment-methods" size="sm" variant="outline">Configurar</ButtonLink>}>
          Los jugadores necesitan tus datos de pago para enviar sus comprobantes.
        </Alert>
      )}

      <Panel className="grid grid-cols-2 gap-px overflow-hidden bg-border lg:grid-cols-5 [&>*]:bg-background [&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1">
        <Stat label="Eventos activos" value={s.activeEvents} href="/dashboard/events?status=PUBLISHED" />
        <Stat label="Inscritos en eventos activos" value={s.participantsActive} hint={`${s.participantsTotal} inscripciones válidas en total`} />
        <Stat label="Pagos por revisar" value={s.pendingPayments} href="/dashboard/payments?status=PENDING" />
        <Stat label="Ingresos del mes" value={formatMoney(s.revenueMonthCents)} hint="Pagos aprobados" />
        <Stat label="Ingresos registrados" value={formatMoney(s.revenueTotalCents)} hint="Total aprobado" />
      </Panel>

      <div className="grid gap-8 xl:grid-cols-[1.4fr_1fr]">
        <Section title="Resumen mensual" description="Últimos 6 meses, calculado con tus registros.">
          {s.hasChartData ? (
            <Panel className="grid gap-8 p-5 sm:grid-cols-2">
              <MonthlyBarChart title="Ingresos aprobados" format="money" data={s.monthly.map((m) => ({ month: m.month, value: m.revenueCents }))} />
              <MonthlyBarChart title="Inscripciones" format="count" data={s.monthly.map((m) => ({ month: m.month, value: m.registrations }))} />
            </Panel>
          ) : (
            <EmptyState title="Aún no hay datos suficientes" description="El gráfico aparecerá cuando recibas inscripciones y apruebes pagos." />
          )}
        </Section>

        <Section title="Acciones rápidas">
          <Panel className="divide-y divide-border">
            {[
              { href: "/dashboard/events/new", Icon: CalendarPlus, label: "Crear un evento", text: "Pichanga o torneo" },
              { href: "/dashboard/payments?status=PENDING", Icon: Receipt, label: "Revisar comprobantes", text: `${s.pendingPayments} pendientes` },
              { href: "/dashboard/events", Icon: Copy, label: "Repetir una pichanga", text: "Duplica un evento anterior" },
              { href: "/dashboard/payment-methods", Icon: Wallet, label: "Métodos de pago", text: "Yape y Plin" },
            ].map(({ href, Icon, label, text }) => (
              <Link key={href} href={href} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted">
                <Icon className="size-4 text-muted-foreground" aria-hidden />
                <span className="flex-1">
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block text-xs text-muted-foreground">{text}</span>
                </span>
                <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            ))}
          </Panel>
        </Section>
      </div>

      <div className="grid gap-8 xl:grid-cols-2">
        <Section title="Próximos partidos">
          {s.upcomingMatches.length > 0 ? (
            <Panel className="divide-y divide-border">
              {s.upcomingMatches.map((m) => (
                <Link key={m.id} href={`/dashboard/events/${m.event.id}/matches`} className="block px-4 py-3 transition-colors hover:bg-muted">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="truncate">{m.event.name} · <span className="tabular">{formatDateTime(m.scheduledAt)}</span></span>
                    <MatchBadge status={m.status} />
                  </div>
                  <p className="mt-1 flex items-center gap-2 text-sm font-medium">
                    <TeamSwatch color={m.homeTeam.color} />{m.homeTeam.name}
                    <span className="tabular text-muted-foreground">{m.status === "IN_PROGRESS" ? `${m.homeScore} – ${m.awayScore}` : "vs"}</span>
                    {m.awayTeam.name}<TeamSwatch color={m.awayTeam.color} />
                  </p>
                </Link>
              ))}
            </Panel>
          ) : (
            <EmptyState title="No hay partidos programados" description="Programa partidos desde la pestaña Partidos de un evento." />
          )}
        </Section>

        <Section title="Eventos recientes" actions={<Link href="/dashboard/events" className="text-sm font-medium text-chart-1 hover:underline">Ver todos</Link>}>
          {s.recentEvents.length > 0 ? (
            <Panel className="divide-y divide-border">
              {s.recentEvents.map((e) => (
                <Link key={e.id} href={`/dashboard/events/${e.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{e.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{formatDate(e.startsAt)} · {e.venue}</p>
                  </div>
                  <span className="tabular text-xs text-muted-foreground">{e.occupied}/{e.maxParticipants}</span>
                  <EventStatusBadge status={e.status} />
                </Link>
              ))}
            </Panel>
          ) : (
            <EmptyState title="Todavía no creaste eventos" action={<ButtonLink href="/dashboard/events/new" size="sm">Crear el primero</ButtonLink>} />
          )}
        </Section>
      </div>
    </div>
  );
}
