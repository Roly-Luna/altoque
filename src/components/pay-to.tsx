"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { formatMoney, formatPhone } from "@/lib/format";
import type { PaymentMethod } from "@/lib/validators";
import { cn } from "./ui";

export interface Payee {
  holderName: string;
  yapePhone: string | null;
  plinPhone: string | null;
  qrUrl: string | null;
}

const BRAND = {
  YAPE: { label: "Yape", on: "border-[#742284] bg-[#742284] text-white", panel: "bg-[#742284]" },
  PLIN: { label: "Plin", on: "border-[#0079a5] bg-[#0079a5] text-white", panel: "bg-[#0079a5]" },
} as const;

/** A quién y cuánto pagar. Lo usan los jugadores (al organizador) y los organizadores (a Al Toque Deportes). */
export function PayTo({ payee, total, method, onMethod }: { payee: Payee; total: number; method: PaymentMethod; onMethod: (m: PaymentMethod) => void }) {
  const [copied, setCopied] = useState(false);
  const phone = method === "YAPE" ? payee.yapePhone : payee.plinPhone;
  const brand = BRAND[method];

  async function copy() {
    if (!phone) return;
    try {
      await navigator.clipboard.writeText(phone);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* el número sigue visible para copiarlo a mano */
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Medio de pago">
        {(["YAPE", "PLIN"] as const).map((m) => {
          const available = m === "YAPE" ? !!payee.yapePhone : !!payee.plinPhone;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={method === m}
              disabled={!available}
              onClick={() => onMethod(m)}
              className={cn(
                "flex h-13 items-center justify-center gap-2 rounded-2xl border-2 font-bold transition active:scale-[0.98] disabled:opacity-40",
                method === m ? BRAND[m].on : "border-border-strong bg-card hover:border-fg",
              )}
            >
              {method === m && <Check className="size-5 animate-pop" aria-hidden />}
              {BRAND[m].label}
              {!available && <span className="text-xs font-medium">(no recibe)</span>}
            </button>
          );
        })}
      </div>

      <div className={cn("rounded-3xl p-5 text-center text-white transition-colors", brand.panel)}>
        <p className="text-sm font-medium text-white/85">Paga exactamente</p>
        <p key={total} className="font-display animate-pop text-4xl font-extrabold tabular">
          {formatMoney(total)}
        </p>
        {phone && (
          <>
            <p className="mt-3 text-sm text-white/85">
              al {brand.label} de <strong className="text-white">{payee.holderName}</strong>
            </p>
            <button
              type="button"
              onClick={copy}
              className="mt-2 inline-flex items-center gap-3 rounded-full bg-white px-5 py-2.5 text-lg font-bold tabular text-[#1b1b1b] transition hover:scale-[1.03] active:scale-95"
            >
              {formatPhone(phone)}
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#05643a]" aria-live="polite">
                {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                {copied ? "Copiado" : "Copiar"}
              </span>
            </button>
          </>
        )}
        {payee.qrUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={payee.qrUrl} alt={`QR de ${payee.holderName}`} className="mx-auto mt-4 size-44 rounded-2xl bg-white object-contain p-2" />
        )}
      </div>
    </div>
  );
}
