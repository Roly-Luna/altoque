import type { Metadata } from "next";
import { Check } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Alert, PageHeader } from "@/components/ui/feedback";
import { listPublicPlans } from "@backend/modules/subscriptions/subscription.service";
import { formatMoney } from "@shared/format";

export const metadata: Metadata = { title: "Planes" };
export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const plans = await listPublicPlans();
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <PageHeader
        title="Planes para organizadores"
        description="Jugar e inscribirse siempre es gratis para los jugadores. Los organizadores eligen cómo pagar por la plataforma."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {plans.map((plan) => (
          <div key={plan.id} className={`flex flex-col rounded-lg border p-6 ${plan.code === "PRO_MONTHLY" ? "border-primary dark:border-success" : "border-border"}`}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">{plan.name}</h2>
              {plan.code === "PRO_MONTHLY" && <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">Recomendado</span>}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
            <p className="mt-6">
              <span className="tabular text-3xl font-semibold">{formatMoney(plan.priceCents)}</span>
              <span className="text-sm text-muted-foreground"> {plan.interval === "MONTHLY" ? "al mes" : "por evento"} + IGV</span>
            </p>
            <p className="tabular text-sm text-muted-foreground">{formatMoney(plan.priceWithIgvCents)} con IGV (18%)</p>
            <ul className="mt-6 flex-1 space-y-2 text-sm">
              {plan.features.map((f) => (
                <li key={f} className="flex gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-chart-1" aria-hidden />
                  {f}
                </li>
              ))}
            </ul>
            <ButtonLink href="/dashboard/billing" className="mt-6" variant={plan.code === "PRO_MONTHLY" ? "primary" : "outline"}>
              Elegir {plan.name}
            </ButtonLink>
          </div>
        ))}
      </div>
      <Alert tone="info" title="Precios referenciales">
        Propuesta inicial de precios. En esta versión no se realizan cobros: puedes usar Al Toque con un plan de demostración y registrar tu
        solicitud de plan sin pagar.
      </Alert>
    </div>
  );
}
