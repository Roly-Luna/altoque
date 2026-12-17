"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ImageIcon, X } from "lucide-react";
import type { AdminPayment } from "@/server/plans";
import { api } from "@/lib/api";
import { formatMoney, formatShortDay, formatTime } from "@/lib/format";
import { PLAN_LABELS } from "@/lib/validators";
import { ReceiptDialog, RejectDialog } from "./review-dialogs";
import { toast } from "./toast";
import { Button, StatusBadge } from "./ui";

/** Pagos de suscripción. Aprobar activa el plan al instante. */
export function AdminPayments({ payments }: { payments: AdminPayment[] }) {
  const router = useRouter();
  const [open, setOpen] = useState<{ payment: AdminPayment; mode: "receipt" | "reject" } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const show = (payment: AdminPayment, mode: "receipt" | "reject") => (setError(null), setOpen({ payment, mode }));

  async function review(p: AdminPayment, decision: "approve" | "reject", reason?: string) {
    setBusy(p.id);
    setError(null);
    try {
      await api(`/api/admin/pagos/${p.id}`, { json: { decision, reason } });
      setOpen(null);
      toast(decision === "approve" ? `Plan activado para ${p.organizer_name}` : "Pago rechazado");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(null);
    }
  }

  const shared = open && {
    payment: { ...open.payment, payer: open.payment.organizer_name, pending: open.payment.status === "PENDING" },
    busy: busy === open.payment.id,
    error,
    onClose: () => setOpen(null),
  };
  return (
    <>
      <ul className="surface divide-y overflow-hidden">
        {payments.map((p) => (
          <li key={p.id} className="grid gap-3 p-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] md:items-center">
            <div className="min-w-0">
              <p className="truncate font-bold">{p.organizer_name}</p>
              <p className="truncate text-sm text-muted-fg">{p.organizer_email}</p>
            </div>
            <div className="text-sm">
              <p className="flex items-center gap-2 font-semibold">
                {PLAN_LABELS[p.plan]} · <span className="tabular">{formatMoney(p.amount_cents)}</span>
                {p.status !== "PENDING" && <StatusBadge status={p.status} />}
              </p>
              <p className="text-muted-fg">
                {p.method === "YAPE" ? "Yape" : "Plin"} <span className="font-mono">{p.operation_number}</span> · {formatShortDay(p.created_at)}, {formatTime(p.created_at)}
              </p>
              {p.reject_reason && <p className="text-bad">Motivo: {p.reject_reason}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              {p.has_receipt && (
                <Button variant="outline" size="sm" onClick={() => show(p, "receipt")}>
                  <ImageIcon className="size-4" aria-hidden /> Captura
                </Button>
              )}
              {p.status === "PENDING" && (
                <>
                  <Button variant="danger" size="sm" onClick={() => show(p, "reject")}>
                    <X className="size-4" aria-hidden /> Rechazar
                  </Button>
                  <Button size="sm" onClick={() => show(p, "receipt")}>
                    <Check className="size-4" aria-hidden /> Revisar
                  </Button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {open?.mode === "receipt" && (
        <ReceiptDialog {...shared!} src={`/api/admin/pagos/${open.payment.id}/captura`} onApprove={() => review(open.payment, "approve")} onReject={() => show(open.payment, "reject")} />
      )}
      {open?.mode === "reject" && <RejectDialog {...shared!} text="El organizador verá el motivo y podrá volver a pagar." onReject={(reason) => review(open.payment, "reject", reason)} />}
    </>
  );
}
