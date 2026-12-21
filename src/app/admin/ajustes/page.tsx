import { requireOwner } from "@/server/session";
import { getSettings } from "@/server/plans";
import { QrUploader } from "@/components/qr-uploader";
import { SettingsForm } from "@/components/settings-form";
import { PageHeader } from "@/components/ui";
import { centsToInput } from "@/lib/format";

export default async function SettingsPage() {
  await requireOwner();
  const s = await getSettings();
  return (
    <div className="space-y-6">
      <PageHeader title="Ajustes" text="Dónde te pagan los organizadores, los precios y los días de prueba gratis. Los cambios de precio valen para los pagos nuevos." />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <SettingsForm
          initial={{
            holderName: s.holder_name ?? "",
            yapePhone: s.yape_phone ?? "",
            plinPhone: s.plin_phone ?? "",
            priceMonth: centsToInput(s.price_month_cents),
            priceEvent: centsToInput(s.price_event_cents),
            priceTournament: centsToInput(s.price_tournament_cents),
            trialDays: String(s.trial_days),
          }}
        />
        <QrUploader endpoint="/api/admin/qr" src={s.qr_v ? `/api/plan-qr?v=${s.qr_v}` : null} hint="Los organizadores lo escanean para pagarte." />
      </div>
    </div>
  );
}
