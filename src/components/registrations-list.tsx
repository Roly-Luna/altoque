"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ClipboardList, ImageIcon, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { DOC_LABELS } from "@/lib/validators";
import { Alert, Button, Input, StatusBadge, cn } from "./ui";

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
  created_at: string;
}

const FILTERS = [
  { key: "PENDING", label: "Por validar" },
  { key: "APPROVED", label: "Pagados" },
  { key: "REJECTED", label: "Rechazados" },
  { key: "ALL", label: "Todos" },
] as const;
type Filter = (typeof FILTERS)[number]["key"];

const QUICK_REASONS = ["No llegó el pago", "Monto incorrecto", "Número de operación no coincide"];

const time = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function RegistrationsList({ registrations, eventName }: { registrations: RegistrationItem[]; eventName: string }) {
  const router = useRouter();
  const pending = registrations.filter((r) => r.status === "PENDING").length;
  const [filter, setFilter] = useState<Filter>(pending > 0 ? "PENDING" : "ALL");
  const [receiptFor, setReceiptFor] = useState<RegistrationItem | null>(null);
  const [rejecting, setRejecting] = useState<RegistrationItem | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const shown = filter === "ALL" ? registrations : registrations.filter((r) => r.status === filter);

  async function review(r: RegistrationItem, decision: "approve" | "reject", why?: string) {
    setBusy(r.id);
    setError(null);
    try {
      await api(`/api/panel/registrations/${r.id}/review`, { json: { decision, reason: why } });
      setRejecting(null);
      setReceiptFor(null);
      setReason("");
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(null);
    }
  }

  async function copyNames() {
    const players = registrations
      .filter((r) => r.status !== "REJECTED")
      .flatMap((r) => [{ name: r.payer_name, ok: r.status === "APPROVED" }, ...r.guest_names.map((g) => ({ name: `${g} (de ${r.payer_name.split(" ")[0]})`, ok: r.status === "APPROVED" }))]);
    const text = `${eventName}\n${players.map((p, i) => `${i + 1}. ${p.name}${p.ok ? " ✅" : " ⏳"}`).join("\n")}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* sin portapapeles */
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Pagos</h2>
        {registrations.length > 0 && (
          <Button variant="ghost" size="sm" onClick={copyNames}>
            <ClipboardList className="size-4" aria-hidden /> {copied ? "Lista copiada" : "Copiar lista"}
          </Button>
        )}
      </div>

      <div className="flex gap-1 overflow-x-auto" role="tablist">
        {FILTERS.map((f) => {
          const count = f.key === "ALL" ? registrations.length : registrations.filter((r) => r.status === f.key).length;
          return (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "shrink-0 rounded-full px-3 py-1 text-sm font-medium",
                filter === f.key ? "bg-fg text-bg" : "bg-muted text-muted-fg hover:text-fg",
              )}
            >
              {f.label} <span className="tabular opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      {error && <Alert tone="bad">{error}</Alert>}

      {shown.length === 0 ? (
        <p className="rounded-xl border p-6 text-center text-sm text-muted-fg">
          {registrations.length === 0 ? "Aún no hay pagos. Comparte el link del evento." : "Nada por aquí."}
        </p>
      ) : (
        <ul className="space-y-2">
          {shown.map((r) => (
            <li key={r.id} className="rounded-xl border p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">
                    {r.payer_name}
                    {r.spots > 1 && <span className="text-muted-fg"> +{r.spots - 1}</span>}
                  </p>
                  {r.guest_names.length > 0 && <p className="truncate text-sm text-muted-fg">{r.guest_names.join(", ")}</p>}
                  <p className="mt-1 text-xs text-muted-fg">
                    {DOC_LABELS[r.doc_type as keyof typeof DOC_LABELS] ?? r.doc_type} {r.doc_number} · {time.format(new Date(r.created_at))}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-semibold tabular">{formatMoney(r.amount_cents)}</p>
                  <StatusBadge status={r.status} />
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-muted px-3 py-2 text-sm">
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
              {r.status === "REJECTED" && r.reject_reason && <p className="mt-2 text-sm text-bad">Motivo: {r.reject_reason}</p>}
              {r.status === "PENDING" && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button variant="outline" size="sm" onClick={() => setRejecting(r)} disabled={busy === r.id}>
                    <X className="size-4" aria-hidden /> Rechazar
                  </Button>
                  <Button size="sm" onClick={() => review(r, "approve")} loading={busy === r.id}>
                    <Check className="size-4" aria-hidden /> Aprobar
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {receiptFor && (
        <Dialog onClose={() => setReceiptFor(null)} title={`Captura de ${receiptFor.payer_name}`}>
          <p className="text-sm">
            Busca en tu {receiptFor.method === "YAPE" ? "Yape" : "Plin"} la operación <strong className="font-mono">{receiptFor.operation_number}</strong> por{" "}
            <strong>{formatMoney(receiptFor.amount_cents)}</strong>.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/panel/registrations/${receiptFor.id}/receipt`} alt="Captura del pago" className="mt-3 max-h-[60dvh] w-full rounded-lg bg-muted object-contain" />
          {receiptFor.status === "PENDING" && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => (setRejecting(receiptFor), setReceiptFor(null))}>
                Rechazar
              </Button>
              <Button onClick={() => review(receiptFor, "approve")} loading={busy === receiptFor.id}>
                Aprobar
              </Button>
            </div>
          )}
        </Dialog>
      )}

      {rejecting && (
        <Dialog onClose={() => setRejecting(null)} title={`Rechazar pago de ${rejecting.payer_name}`}>
          <p className="text-sm text-muted-fg">El participante verá el motivo y sus cupos quedarán libres.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_REASONS.map((q) => (
              <button key={q} onClick={() => setReason(q)} className={cn("rounded-full border px-3 py-1 text-sm", reason === q && "border-fg")}>
                {q}
              </button>
            ))}
          </div>
          <Input className="mt-3" aria-label="Motivo" placeholder="Motivo" maxLength={160} value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button variant="danger" className="mt-4 w-full" disabled={!reason.trim()} loading={busy === rejecting.id} onClick={() => review(rejecting, "reject", reason.trim())}>
            Rechazar pago
          </Button>
        </Dialog>
      )}
    </section>
  );
}

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--overlay)] p-3 sm:items-center" onClick={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-bg p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
      >
        <div className="mb-2 flex items-center justify-between gap-3">
          <h3 className="font-semibold">{title}</h3>
          <button onClick={onClose} aria-label="Cerrar" className="rounded-lg p-1 hover:bg-muted" autoFocus>
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
