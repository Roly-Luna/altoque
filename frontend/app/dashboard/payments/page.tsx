import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/feedback";
import { PaymentsSection } from "@/components/dashboard/payments-section";
import { requireOrganizer } from "@/lib/auth";

export const metadata: Metadata = { title: "Pagos" };
export const dynamic = "force-dynamic";

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { org } = await requireOrganizer("/dashboard/payments");
  const { status } = await searchParams;
  return (
    <div className="space-y-6">
      <PageHeader title="Pagos de inscripción" description="Valida manualmente cada comprobante. El dinero llega directo a tu Yape o Plin." />
      <PaymentsSection org={org} status={status} base="/dashboard/payments" />
    </div>
  );
}
