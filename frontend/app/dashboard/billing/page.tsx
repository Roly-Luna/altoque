import type { Metadata } from "next";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Alert, PageHeader, Section } from "@/components/ui/feedback";
import { CancelOrderButton, PlanRequestButton } from "@/components/dashboard/plan-request";
import { requireOrganizer } from "@/lib/auth";
import { getBillingOverview } from "@backend/modules/subscriptions/subscription.service";
import { formatDate, formatMoney } from "@shared/format";

export const metadata: Metadata = { title: "Plan" };
export const dynamic = "force-dynamic";

const ORDER_LABEL = { PENDING: "Pendiente de cobro", PAID: "Pagado", CANCELED: "Anulado", FAILED: "Fallido" } as const;

export default async function BillingPage() {
  const { org } = await requireOrganizer("/dashboard/billing");
  const { subscription, plans, orders } = await getBillingOverview(org);
  const pendingPlanIds = new Set(orders.filter((o) => o.status === "PENDING").map((o) => o.planId));
  return (
    <div className="max-w-4xl space-y-8">
      <PageHeader title="Plan de Al Toque" description="Pagos del organizador por usar la plataforma (separados de las inscripciones de jugadores)." />
      {subscription && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-4">
          <div className="flex-1">
            <p className="text-sm text-muted-foreground">Plan actual</p>
            <p className="text-lg font-semibold">{subscription.plan.name}</p>
            <p className="text-sm text-muted-foreground">Desde {formatDate(subscription.currentPeriodStart)} · {subscription.plan.description}</p>
          </div>
          <Badge tone={subscription.status === "DEMO" ? "info" : "success"}>{subscription.status === "DEMO" ? "Demostración" : subscription.status}</Badge>
        </div>
      )}
      <Alert tone="info" title="Cobros no habilitados">
        Los precios son una propuesta inicial. Solicitar un plan solo registra tu interés: no se realiza ningún cobro ni se activa automáticamente.
      </Alert>
      <Section title="Planes disponibles">
        <div className="grid gap-4 md:grid-cols-2">
          {plans.map((p) => (
            <div key={p.id} className="flex flex-col rounded-lg border border-border p-5">
              <p className="font-semibold">{p.name}</p>
              <p className="mt-1 text-sm text-muted-foreground">{p.description}</p>
              <p className="mt-4"><span className="tabular text-2xl font-semibold">{formatMoney(p.priceCents)}</span> <span className="text-sm text-muted-foreground">{p.interval === "MONTHLY" ? "/ mes" : "/ evento"} + IGV</span></p>
              <p className="tabular text-xs text-muted-foreground">Total con IGV 18%: {formatMoney(p.priceWithIgvCents)}</p>
              <ul className="mt-4 flex-1 space-y-1.5 text-sm">
                {p.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-chart-1" aria-hidden />{f}</li>)}
              </ul>
              <div className="mt-5">
                <PlanRequestButton planCode={p.code as "EVENT_SINGLE" | "PRO_MONTHLY"} label={pendingPlanIds.has(p.id) ? "Solicitud pendiente" : `Solicitar ${p.name}`} disabled={pendingPlanIds.has(p.id)} />
              </div>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Solicitudes">
        {orders.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin solicitudes.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[36rem] text-sm">
              <thead className="bg-muted text-left text-xs text-muted-foreground">
                <tr><th className="px-4 py-2 font-medium">Fecha</th><th className="px-4 py-2 font-medium">Plan</th><th className="px-4 py-2 text-right font-medium">Subtotal</th><th className="px-4 py-2 text-right font-medium">IGV</th><th className="px-4 py-2 text-right font-medium">Total</th><th className="px-4 py-2 font-medium">Estado</th><th className="px-4 py-2" /></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-2">{formatDate(o.createdAt)}</td>
                    <td className="px-4 py-2">{o.plan.name}</td>
                    <td className="tabular px-4 py-2 text-right">{formatMoney(o.subtotalCents)}</td>
                    <td className="tabular px-4 py-2 text-right">{formatMoney(o.igvCents)}</td>
                    <td className="tabular px-4 py-2 text-right font-medium">{formatMoney(o.totalCents)}</td>
                    <td className="px-4 py-2"><Badge tone={o.status === "PENDING" ? "warning" : "neutral"}>{ORDER_LABEL[o.status]}</Badge></td>
                    <td className="px-4 py-2 text-right">{o.status === "PENDING" && <CancelOrderButton orderId={o.id} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  );
}
