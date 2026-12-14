import type { Metadata } from "next";
import { Alert, PageHeader } from "@/components/ui/feedback";
import { PaymentMethodsManager } from "@/components/dashboard/payment-methods-manager";
import { requireOrganizer } from "@/lib/auth";
import { listPaymentMethods } from "@backend/modules/payments/payment-method.service";

export const metadata: Metadata = { title: "Métodos de pago" };
export const dynamic = "force-dynamic";

export default async function PaymentMethodsPage() {
  const { org } = await requireOrganizer("/dashboard/payment-methods");
  const methods = await listPaymentMethods(org);
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Yape y Plin" description="Los jugadores ven estos datos solo después de reservar su cupo." />
      <Alert tone="info" title="El dinero llega directo a ti">
        Al Toque no recibe ni custodia los pagos de inscripción y no puede verificar transferencias automáticamente: revisa cada comprobante en tu app antes de aprobarlo.
      </Alert>
      <PaymentMethodsManager methods={methods.map((m) => ({ id: m.id, type: m.type, holderName: m.holderName, phoneNumber: m.phoneNumber, isActive: m.isActive, hasQr: !!m.qrImageKey }))} />
    </div>
  );
}
