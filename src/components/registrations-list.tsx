"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ImageIcon, Inbox, Mail, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { METHOD_LABELS } from "@/lib/validators";
import { OldReceiptAlert, formatPaidAt } from "./old-receipt-alert";
import { ReceiptDialog, RejectDialog } from "./review-dialogs";
import { toast } from "./toast";
import { Alert, Button, EmptyState, StatusBadge, cn } from "./ui";

export interface RegistrationItem {
  id: string;
  code: string;
  payer_name: string;
  spots: number;
  guest_names: string[];
  amount_cents: number;
  method: "YAPE" | "PLIN" | "MANUAL";
  operation_number: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reject_reason: string | null;
  has_receipt: boolean;
  email: string | null;
  paid_at: string | null;
  old_receipt: boolean;
  paid_before_event: boolean;
  created_at: string;
}

const FILTERS = [
  { key: "PENDING", label: "Por validar" },
  { key: "APPROVED", label: "Pagados" },
  { key: "REJECTED", label: "Rechazados" },
  { key: "ALL", label: "Todos" },
] as const;
type Filter = (typeof FILTERS)[number]["key"];

const time = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function RegistrationsList({ registrations }: { registrations: RegistrationItem[] }) {
  const router = useRouter();
  const pending = registrations.filter((r) => r.status === "PENDING").length;
  const [filter, setFilter] = useState<Filter>(pending > 0 ? "PENDING" : "ALL");
  const [receiptFor, setReceiptFor] = useState<RegistrationItem | null>(null);
  const [rejecting, setRejecting] = useState<RegistrationItem | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const shown = filter === "ALL" ? registrations : registrations.filter((r) => r.status === filter);

  async function review(r: RegistrationItem, decision: "approve" | "reject", why?: string) {
    setBusy(r.id);
    setError(null);
    try {
      await api(`/api/panel/registrations/${r.id}/review`, { json: { decision, reason: why } });
      setRejecting(null);
      setReceiptFor(null);
      toast(decision === "approve" ? `Pago de ${r.payer_name.split(" ")[0]} aprobado` : "Pago rechazado");
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Pagos</h2>
      </div>

      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 py-1" role="tablist">
        {FILTERS.map((f) => {
          const count = f.key === "ALL" ? registrations.length : registrations.filter((r) => r.status === f.key).length;
          return (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "shrink-0 rounded-full px-4 py-2 text-sm font-bold transition",
                filter === f.key ? "bg-fg text-bg" : "bg-muted text-muted-fg hover:text-fg",
              )}
            >
              {f.label} <span className="tabular opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      {error && !receiptFor && !rejecting && <Alert tone="bad">{error}</Alert>}
      {shown.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={registrations.length === 0 ? "Aún no hay pagos" : "Nada por aquí"}
          text={registrations.length === 0 ? "Comparte el link del versus: cuando alguien pague, aparecerá aquí con su captura." : "No hay pagos con este estado."}
        />
      ) : (
        <ul className="stagger space-y-3">
          {shown.map((r) => (
            <li key={r.id} className={cn("surface p-4 sm:p-5", r.status === "PENDING" && (r.old_receipt ? "border-bad/60" : "border-warn/60"))}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-lg font-bold leading-tight">
                    {r.payer_name}
                    {r.spots > 1 && <span className="text-muted-fg"> +{r.spots - 1}</span>}
                  </p>
                  {r.guest_names.length > 0 && <p className="truncate text-sm text-muted-fg">{r.guest_names.join(", ")}</p>}
                  <p className="mt-1 text-xs text-muted-fg">
                    Enviado {time.format(new Date(r.created_at))}
                    {r.email && (
                      <span className="ml-2 inline-flex items-center gap-1">
                        · <Mail className="size-3.5" aria-hidden /> le avisamos por correo
                      </span>
                    )}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display mb-1 text-xl font-extrabold tabular">{formatMoney(r.amount_cents)}</p>
                  <StatusBadge status={r.status} />
                </div>
              </div>
              <div className="mt-4 overflow-hidden rounded-2xl border bg-muted/60">
                <dl className="grid grid-cols-3 divide-x text-center">
                  <div className="flex flex-col items-center justify-center gap-1 px-2 py-3">
                    <dt className="text-xs font-semibold text-muted-fg">Medio</dt>
                    <dd className={cn("font-extrabold", r.method === "YAPE" ? "text-[#742284] dark:text-[#d58be3]" : r.method === "PLIN" ? "text-[#0089ab] dark:text-[#5fd3f0]" : "")}>
                      {METHOD_LABELS[r.method]}
                    </dd>
                  </div>
                  <div className="flex min-w-0 flex-col items-center justify-center gap-1 px-2 py-3">
                    <dt className="text-xs font-semibold text-muted-fg">N.º de operación</dt>
                    <dd className="max-w-full truncate font-mono font-bold tracking-wide">{r.operation_number ?? "—"}</dd>
                  </div>
                  <div className="flex flex-col items-center justify-center gap-1 px-2 py-3">
                    <dt className="text-xs font-semibold text-muted-fg">Fecha y hora del pago</dt>
                    <dd className={cn("font-bold tabular", !r.paid_at && "font-normal text-muted-fg", r.old_receipt && "text-bad")}>
                      {r.paid_at ? formatPaidAt(r.paid_at, r.created_at) : r.method === "MANUAL" ? "Lo agregaste a mano" : "Ver en la captura"}
                    </dd>
                  </div>
                </dl>
                {r.has_receipt && (
                  <button onClick={() => setReceiptFor(r)} className="flex w-full items-center justify-center gap-1.5 border-t bg-card/60 py-2.5 text-sm font-bold text-primary transition hover:bg-primary-soft">
                    <ImageIcon className="size-4" aria-hidden /> Ver captura
                  </button>
                )}
              </div>
              {r.status === "PENDING" && oldReceiptAlert(r, "mt-3")}
              {r.status === "REJECTED" && r.reject_reason && <p className="mt-2 text-sm text-bad">Motivo: {r.reject_reason}</p>}
              {r.status === "PENDING" && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button variant="outline" onClick={() => setRejecting(r)} disabled={busy === r.id}>
                    <X className="size-4" aria-hidden /> Rechazar
                  </Button>
                  {/* Con advertencia no se aprueba de un toque: primero se ve la captura. */}
                  {r.old_receipt && r.has_receipt ? (
                    <Button onClick={() => setReceiptFor(r)} disabled={busy === r.id}>
                      <ImageIcon className="size-4" aria-hidden /> Revisar
                    </Button>
                  ) : (
                    <Button onClick={() => review(r, "approve")} loading={busy === r.id}>
                      <Check className="size-4" aria-hidden /> Aprobar
                    </Button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {receiptFor && (
        <ReceiptDialog
          payment={reviewable(receiptFor)}
          src={`/api/panel/registrations/${receiptFor.id}/receipt`}
          busy={busy === receiptFor.id}
          error={error}
          warning={receiptFor.status === "PENDING" && oldReceiptAlert(receiptFor, "mb-3")}
          onClose={() => setReceiptFor(null)}
          onApprove={() => review(receiptFor, "approve")}
          onReject={() => (setRejecting(receiptFor), setReceiptFor(null))}
        />
      )}
      {rejecting && (
        <RejectDialog
          key={rejecting.id}
          payment={reviewable(rejecting)}
          suggestedReason={rejecting.old_receipt ? "La captura es de una fecha anterior" : undefined}
          text="El participante verá el motivo y sus cupos quedarán libres."
          busy={busy === rejecting.id}
          error={error}
          onClose={() => setRejecting(null)}
          onReject={(reason) => review(rejecting, "reject", reason)}
        />
      )}
    </section>
  );
}

const oldReceiptAlert = (r: RegistrationItem, className: string) =>
  r.old_receipt && r.paid_at && <OldReceiptAlert paidAt={r.paid_at} sentAt={r.created_at} beforeEvent={r.paid_before_event} className={className} />;

const reviewable = (r: RegistrationItem) => ({ ...r, payer: r.payer_name, pending: r.status === "PENDING" });
