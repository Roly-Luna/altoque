import { requireOrganizer } from "@/server/session";
import { ProfileForm } from "@/components/profile-form";
import { QrUploader } from "@/components/qr-uploader";
import { Alert } from "@/components/ui";

export default async function PaymentsSettingsPage({ searchParams }: { searchParams: Promise<{ bienvenida?: string }> }) {
  const organizer = await requireOrganizer();
  const { bienvenida } = await searchParams;

  return (
    <div className="mx-auto max-w-lg space-y-6">
      {bienvenida && (
        <Alert tone="ok">
          ¡Te damos la bienvenida a Al Toque! Tienes 1 mes gratis. Registra tu Yape o Plin y crea tu primer evento.
        </Alert>
      )}
      <div>
        <h1 className="text-xl font-bold">Cobros</h1>
        <p className="mt-1 text-sm text-muted-fg">Así te pagan tus jugadores. El dinero llega directo a tu Yape o Plin: Al Toque no lo toca.</p>
      </div>
      <ProfileForm
        initial={{
          name: organizer.name,
          holderName: organizer.holder_name ?? "",
          yapePhone: organizer.yape_phone ?? "",
          plinPhone: organizer.plin_phone ?? "",
        }}
      />
      <QrUploader organizerId={organizer.id} hasQr={organizer.has_qr} />
      <p className="text-xs text-muted-fg">Cuenta: {organizer.email}</p>
    </div>
  );
}
