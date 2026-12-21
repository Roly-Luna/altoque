"use client";

import { useState, type ReactNode } from "react";
import { formatMoney } from "@/lib/format";
import { Dialog } from "./dialog";
import { Alert, Button, Input, cn } from "./ui";

export interface Reviewable {
  id: string;
  payer: string;
  method: "YAPE" | "PLIN" | "MANUAL";
  operation_number: string | null;
  amount_cents: number;
  pending: boolean;
}

interface ActionProps {
  payment: Reviewable;
  busy: boolean;
  error: string | null;
  onClose: () => void;
}

/** Captura ampliada con los datos que hay que buscar en Yape o Plin. */
export function ReceiptDialog({ payment: p, src, busy, error, onClose, warning, onApprove, onReject }: ActionProps & { src: string; warning?: ReactNode; onApprove: () => void; onReject: () => void }) {
  return (
    <Dialog onClose={onClose} title={`Captura de ${p.payer}`}>
      {warning}
      <p>
        Busca en tu {p.method === "YAPE" ? "Yape" : "Plin"} la operación <strong className="font-mono">{p.operation_number}</strong> por <strong>{formatMoney(p.amount_cents)}</strong>.
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="Captura del pago" className="mt-3 max-h-[55dvh] w-full rounded-2xl bg-muted object-contain" />
      {error && (
        <Alert tone="bad" className="mt-3">
          {error}
        </Alert>
      )}
      {p.pending && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={onReject} disabled={busy}>
            Rechazar
          </Button>
          <Button onClick={onApprove} loading={busy}>
            Sí, llegó
          </Button>
        </div>
      )}
    </Dialog>
  );
}

const QUICK_REASONS = ["No llegó el pago", "Monto incorrecto", "Número de operación no coincide"];

/** suggestedReason: motivo ya elegido al abrir; se puede cambiar. */
export function RejectDialog({ payment, text, suggestedReason, busy, error, onClose, onReject }: ActionProps & { text: string; suggestedReason?: string; onReject: (reason: string) => void }) {
  const [reason, setReason] = useState(suggestedReason ?? "");
  return (
    <Dialog onClose={onClose} title={`Rechazar pago de ${payment.payer}`}>
      <p className="text-muted-fg">{text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {(suggestedReason ? [suggestedReason, ...QUICK_REASONS] : QUICK_REASONS).map((q) => (
          <button
            key={q}
            type="button"
            aria-pressed={reason === q}
            onClick={() => setReason(q)}
            className={cn("rounded-full border px-3.5 py-1.5 text-sm font-medium transition", reason === q ? "border-primary bg-primary-soft" : "hover:bg-muted")}
          >
            {q}
          </button>
        ))}
      </div>
      <Input className="mt-3" aria-label="Motivo" placeholder="Motivo" maxLength={160} value={reason} onChange={(e) => setReason(e.target.value)} />
      {error && (
        <Alert tone="bad" className="mt-3">
          {error}
        </Alert>
      )}
      <Button variant="danger" className="mt-4 w-full" disabled={!reason.trim()} loading={busy} onClick={() => onReject(reason.trim())}>
        Rechazar pago
      </Button>
    </Dialog>
  );
}
