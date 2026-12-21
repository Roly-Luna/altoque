"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ImageIcon, Inbox, Mail, MessageCircle, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { DOC_LABELS } from "@/lib/validators";
import { approvedText, whatsappLink } from "@/lib/share-text";
import { ReceiptDialog, RejectDialog } from "./review-dialogs";
import { toast } from "./toast";
import { Alert, Button, EmptyState, StatusBadge, buttonClasses, cn } from "./ui";

export interface RegistrationItem {
  id: string;
  code: string;
  payer_name: string;
  doc_type: string;
  doc_number: string;
  spots: number;
  guest_names: string[];
  amount_cents: number;
  method: "YAPE" | "PLIN";
  operation_number: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reject_reason: string | null;
  has_receipt: boolean;
  phone: string | null;
  email: string | null;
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

export function RegistrationsList({
  registrations,
  eventName,
  when,
  origin,
}: {
  registrations: RegistrationItem[];
  eventName: string;
  when: string;
  origin: string;
}) {
  const router = useRouter();
  const pending = registrations.filter((r) => r.status === "PENDING").length;
  const [filter, setFilter] = useState<Filter>(pending > 0 ? "PENDING" : "ALL");
  const [receiptFor, setReceiptFor] = useState<RegistrationItem | null>(null);
  const [rejecting, setRejecting] = useState<RegistrationItem | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Tras aprobar a alguien que dejó su WhatsApp, se ofrece avisarle (la fila sale del filtro «Por validar»).
  const [notify, setNotify] = useState<RegistrationItem | null>(null);
  const notifyLink = (r: RegistrationItem) => whatsappLink(approvedText({ name: r.payer_name, event: eventName, when, url: `${origin}/p/${r.code}` }), r.phone);

  const shown = filter === "ALL" ? registrations : registrations.filter((r) => r.status === filter);

  async function review(r: RegistrationItem, decision: "approve" | "reject", why?: string) {
    setBusy(r.id);
    setError(null);
    try {
      await api(`/api/panel/registrations/${r.id}/review`, { json: { decision, reason: why } });
      setRejecting(null);
      setReceiptFor(null);
      toast(decision === "approve" ? `Pago de ${r.payer_name.split(" ")[0]} aprobado` : "Pago rechazado");
      setNotify(decision === "approve" && r.phone ? r : null);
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
      {notify && (
        <div className="surface flex flex-wrap items-center gap-3 border-primary/40 p-4">
          <p className="min-w-0 flex-1 text-sm">
            <strong>{notify.payer_name.split(" ")[0]}</strong> ya está en la lista. ¿Le avisas por WhatsApp?
          </p>
          <a href={notifyLink(notify)} target="_blank" rel="noreferrer" onClick={() => setNotify(null)} className={buttonClasses("primary", "sm")}>
            <MessageCircle className="size-4" aria-hidden /> Avisar
          </a>
          <Button variant="ghost" size="sm" onClick={() => setNotify(null)}>
            Ahora no
          </Button>
        </div>
      )}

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
                    {DOC_LABELS[r.doc_type as keyof typeof DOC_LABELS] ?? r.doc_type} {r.doc_number} · {time.format(new Date(r.created_at))}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display mb-1 text-lg font-extrabold tabular">{formatMoney(r.amount_cents)}</p>
                  <StatusBadge status={r.status} />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-muted px-4 py-2.5 text-sm">
                <span className={cn("font-semibold", r.method === "YAPE" ? "text-[#742284] dark:text-[#d58be3]" : "text-[#0089ab] dark:text-[#5fd3f0]")}>
                  {r.method === "YAPE" ? "Yape" : "Plin"}
                </span>
                <span>
                  Op. <strong className="font-mono">{r.operation_number}</strong>
                </span>
                {r.has_receipt && (
                  <button onClick={() => setReceiptFor(r)} className="ml-auto inline-flex items-center gap-1 font-medium text-primary hover:underline">
                    <ImageIcon className="size-4" aria-hidden /> Ver captura
                  </button>
                )}
              </div>
              {(r.phone || r.email) && (
                <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-muted-fg">
                  {r.phone && <span>WhatsApp {r.phone}</span>}
                  {r.email && (
                    <span className="inline-flex items-center gap-1">
                      <Mail className="size-3.5" aria-hidden /> Le avisamos por correo
                    </span>
                  )}
                </p>
              )}
              {r.status === "REJECTED" && r.reject_reason && <p className="mt-2 text-sm text-bad">Motivo: {r.reject_reason}</p>}
              {r.status === "APPROVED" && r.phone && (
                <a
                  href={notifyLink(r)}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonClasses("outline", "sm", "mt-3 w-full")}
                >
                  <MessageCircle className="size-4" aria-hidden /> Avisar a {r.payer_name.split(" ")[0]} por WhatsApp
                </a>
              )}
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
