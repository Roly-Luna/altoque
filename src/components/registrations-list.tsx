"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ImageIcon, Inbox, Mail, TriangleAlert, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { METHOD_LABELS } from "@/lib/validators";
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
          text={registrations.length === 0 ? "Comparte el link del evento: cuando alguien pague, aparecerá aquí con su captura." : "No hay pagos con este estado."}
        />
      ) : (
        <ul className="stagger space-y-3">
          {shown.map((r) => (
            <li key={r.id} className="surface p-4">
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
                  <p className="font-display mb-1 text-lg font-extrabold tabular">{formatMoney(r.amount_cents)}</p>
                  <StatusBadge status={r.status} />
                </div>
              </div>
              <div className="mt-3 rounded-2xl bg-muted p-3 text-sm">
                <dl className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4 gap-y-0.5 [&_dt]:text-xs [&_dt]:text-muted-fg">
                  <dt>Medio</dt>
                  <dt>N.º de operación</dt>
                  <dt>Fecha y hora del pago</dt>
                  <dd className={cn("font-semibold", r.method === "YAPE" ? "text-[#742284] dark:text-[#d58be3]" : r.method === "PLIN" ? "text-[#0089ab] dark:text-[#5fd3f0]" : "")}>
                    {METHOD_LABELS[r.method]}
                  </dd>
                  <dd className="truncate font-mono font-bold">{r.operation_number ?? "—"}</dd>
                  <dd className={cn("font-semibold tabular", !r.paid_at && "font-normal text-muted-fg")}>
                    {r.paid_at ? time.format(new Date(r.paid_at)) : r.method === "MANUAL" ? "Lo agregaste a mano" : "Ver en la captura"}
                  </dd>
                </dl>
                {r.has_receipt && (
                  <button onClick={() => setReceiptFor(r)} className="mt-2 inline-flex items-center gap-1 font-medium text-primary hover:underline">
                    <ImageIcon className="size-4" aria-hidden /> Ver captura
                  </button>
                )}
              </div>
              {r.old_receipt && (
                <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-warn">
                  <TriangleAlert className="size-4 shrink-0" aria-hidden /> La captura es de antes de que crearas este evento. Revísala bien.
                </p>
              )}
              {r.status === "REJECTED" && r.reject_reason && <p className="mt-2 text-sm text-bad">Motivo: {r.reject_reason}</p>}
              {r.status === "PENDING" && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button variant="outline" onClick={() => setRejecting(r)} disabled={busy === r.id}>
                    <X className="size-4" aria-hidden /> Rechazar
                  </Button>
                  <Button onClick={() => review(r, "approve")} loading={busy === r.id}>
                    <Check className="size-4" aria-hidden /> Aprobar
                  </Button>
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
          onClose={() => setReceiptFor(null)}
          onApprove={() => review(receiptFor, "approve")}
          onReject={() => (setRejecting(receiptFor), setReceiptFor(null))}
        />
      )}
      {rejecting && (
        <RejectDialog
          payment={reviewable(rejecting)}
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

const reviewable = (r: RegistrationItem) => ({ ...r, payer: r.payer_name, pending: r.status === "PENDING" });
