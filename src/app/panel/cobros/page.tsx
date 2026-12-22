import { requireOrganizer } from "@/server/session";
import { ProfileForm } from "@/components/profile-form";
import { QrUploader } from "@/components/qr-uploader";
import { Alert, PageHeader } from "@/components/ui";
import { freeDaysText, planStatus } from "@/lib/plan-status";

export default async function PaymentsSettingsPage({ searchParams }: { searchParams: Promise<{ bienvenida?: string }> }) {
  const organizer = await requireOrganizer();
  const { bienvenida } = await searchParams;
  const plan = planStatus(organizer);

  return (
    <div className="space-y-6">
      {bienvenida && (
        <Alert tone="ok">¡Te damos la bienvenida a Al Toque Fútbol! {plan.kind === "trial" && `Tienes ${freeDaysText(plan.daysLeft)}. `}Registra tu Yape o Plin y crea tu primer partido.</Alert>
      )}
      <PageHeader title="Dónde te pagan" text="El dinero llega directo a tu Yape o Plin. Al Toque Fútbol no lo toca." />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <ProfileForm
          initial={{
            name: organizer.name,
            holderName: organizer.holder_name ?? "",
            yapePhone: organizer.yape_phone ?? "",
            plinPhone: organizer.plin_phone ?? "",
          }}
        />
        <QrUploader
          endpoint="/api/panel/profile/qr"
          src={organizer.qr_v ? `/api/qr/${organizer.id}?v=${organizer.qr_v}` : null}
          hint="Tus jugadores lo escanean desde otro celular para pagarte más rápido."
        />
      </div>
      <p className="text-sm text-muted-fg lg:hidden">Cuenta: {organizer.email}</p>
    </div>
  );
}
