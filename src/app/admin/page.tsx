import Link from "next/link";
import { Banknote, Crown, Gift, ShieldCheck, Users } from "lucide-react";
import { requireOwner } from "@/server/session";
import { adminSummary, canCharge, getSettings, listAllPlanPayments, purgePlanReceipts } from "@/server/plans";
import { AdminPayments } from "@/components/admin-payments";
import { Alert, EmptyState, PageHeader, Stat } from "@/components/ui";
import { formatMoney } from "@/lib/format";

export default async function AdminHome() {
  await requireOwner();
  await purgePlanReceipts().catch(() => null);
  const [summary, payments, settings] = await Promise.all([adminSummary(), listAllPlanPayments(), getSettings()]);
  return (
    <div className="space-y-8">
      <PageHeader title="Pagos de suscripción" text="Confirma en tu Yape o Plin que el dinero llegó y aprueba: el plan se activa al instante." />
      {!canCharge(settings) && (
        <Alert tone="warn">
          Todavía no cobras. Registra tu Yape o Plin en{" "}
          <Link href="/admin/ajustes" className="font-bold underline">
            Ajustes
          </Link>{" "}
          y los planes empezarán a pedirse cuando termine el mes gratis de cada organizador.
        </Alert>
      )}
      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={ShieldCheck} label="Por revisar" value={summary.pending} tone="sun" />
        <Stat icon={Banknote} label="Cobrado este mes" value={formatMoney(summary.month_cents)} tone="sky" />
        <Stat icon={Crown} label="Con plan mensual" value={summary.paying} />
        <Stat icon={Gift} label={`En mes gratis, de ${summary.organizers}`} value={summary.trial} tone="violet" />
      </section>
      {payments.length > 0 ? <AdminPayments payments={payments} /> : <EmptyState icon={Users} title="Aún no hay pagos" text="Cuando un organizador pague su plan, aparecerá aquí con su captura." />}
    </div>
  );
}
