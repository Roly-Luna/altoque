import { Receipt } from "lucide-react";
import { EmptyState } from "@/components/ui/feedback";
import { PaymentsReview, type PaymentRow } from "./payments-review";
import { PaymentFilters } from "./payment-filters";
import { listOrganizerPayments } from "@backend/modules/payments/payment.service";
import type { OrganizerContext } from "@backend/modules/organizers/organizer.service";

/** Sección de pagos reutilizada en el panel global y en cada evento. */
export async function PaymentsSection({ org, eventId, status, base }: { org: OrganizerContext; eventId?: string; status?: string; base: string }) {
  const current = status && ["PENDING", "APPROVED", "REJECTED", "REFUNDED", "ALL"].includes(status) ? status : "PENDING";
  const all = await listOrganizerPayments(org, { eventId });
  const counts: Record<string, number> = {};
  for (const p of all) counts[p.status] = (counts[p.status] ?? 0) + 1;
  const list = current === "ALL" ? all : all.filter((p) => p.status === current);
  const rows: PaymentRow[] = list.map((p) => ({
    id: p.id,
    status: p.status,
    amountCents: p.amountCents,
    methodType: p.methodType,
    operationNumber: p.operationNumber,
    submittedAt: p.submittedAt,
    reviewedAt: p.reviewedAt,
    reviewedBy: p.reviewedBy?.fullName ?? null,
    rejectionReason: p.rejectionReason,
    event: { id: p.event.id, name: p.event.name },
    participant: { status: p.participant.status, name: p.participant.user.fullName, email: p.participant.user.email, phone: p.participant.user.profile?.phone ?? null },
    receipts: p.receipts,
  }));
  return (
    <div className="space-y-4">
      <PaymentFilters base={base} current={current} counts={counts} />
      {rows.length > 0 ? (
        <PaymentsReview rows={rows} showEvent={!eventId} />
      ) : (
        <EmptyState icon={<Receipt />} title={current === "PENDING" ? "No tienes comprobantes por revisar" : "No hay pagos en este estado"} />
      )}
    </div>
  );
}
