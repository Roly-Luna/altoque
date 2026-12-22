import { CalendarDays, Clock3, Crown, Trophy, Wrench } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { canCharge, getSettings, listPlanPayments, planPrices } from "@/server/plans";
import { PlanCheckout } from "@/components/plan-checkout";
import { Alert, EmptyState, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { formatDay, formatMoney, formatShortDay } from "@/lib/format";
import { planStatus } from "@/lib/plan-status";
import { PLAN_LABELS } from "@/lib/validators";

export default async function PlanPage() {
  const organizer = await requireOrganizer();
  const [settings, payments] = await Promise.all([getSettings(), listPlanPayments(organizer.id)]);
  const plan = planStatus(organizer);
  const pending = payments.find((p) => p.status === "PENDING");
  const title = { owner: "Cuenta de la empresa", trial: "Prueba gratis", month: "Plan mensual", passes: "Pases", none: "Sin plan" }[plan.kind];

  return (
    <div className="space-y-8">
      <PageHeader title="Mi plan" text="Sin contratos ni cobros automáticos: pagas cuando quieres seguir." />
      <section aria-label="Estado de tu plan" className="grid gap-3 sm:grid-cols-3">
        <Stat icon={Crown} label={plan.until ? `Hasta el ${formatDay(plan.until).toLowerCase()}` : plan.unlimited ? "Sin límite" : "Tus versus activos no se tocan"} value={title} tone={plan.kind === "none" ? "sun" : "green"} className="flex-row items-center" />
        <Stat icon={CalendarDays} label="Versus que puedes crear" value={plan.unlimited ? "Ilimitados" : plan.eventCredits} tone="sky" className="flex-row items-center" />
        <Stat icon={Trophy} label="Torneos que puedes crear" value={plan.unlimited ? "Ilimitados" : plan.tournamentCredits} tone="violet" className="flex-row items-center" />
      </section>

      {pending && (
        <Alert tone="warn">
          Estamos revisando tu pago de {formatMoney(pending.amount_cents)} ({PLAN_LABELS[pending.plan].toLowerCase()}, operación {pending.operation_number}).
        </Alert>
      )}
      {plan.kind === "owner" ? null : canCharge(settings) ? (
        <PlanCheckout
          prices={planPrices(settings)}
          blocked={!!pending}
          payee={{
            holderName: settings.holder_name ?? "Al Toque Deportes",
            yapePhone: settings.yape_phone,
            plinPhone: settings.plin_phone,
            qrUrl: settings.qr_v ? `/api/plan-qr?v=${settings.qr_v}` : null,
          }}
        />
      ) : (
        <EmptyState icon={Wrench} title="Aún no cobramos" text="Sigue creando versus y torneos gratis. Te avisaremos aquí cuando empiecen los planes." />
      )}

      {payments.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">Tus pagos</h2>
          <ul className="surface divide-y overflow-hidden">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center gap-3 p-4">
                <Clock3 className="hidden size-5 text-muted-fg sm:block" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{PLAN_LABELS[p.plan]}</p>
                  <p className="text-sm text-muted-fg">
                    {formatShortDay(p.created_at)} · Op. {p.operation_number}
                  </p>
                  {p.reject_reason && <p className="text-sm text-bad">Motivo: {p.reject_reason}</p>}
                </div>
                <p className="font-bold tabular">{formatMoney(p.amount_cents)}</p>
                <StatusBadge status={p.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
