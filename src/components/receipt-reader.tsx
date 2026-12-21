"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, ImageUp, Loader2, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { compressImage, scanReceipt, type ReceiptScan } from "@/lib/receipt-image";
import { resolveAmount } from "@/lib/receipt-parse";
import { Alert, cn } from "./ui";

type State = "idle" | "reading" | "done" | "failed";

interface AiResult {
  reading: { operationNumber: string | null; amountCents: number | null } | null;
  token: string | null;
}

/**
 * Captura del pago: la lee y decide el monto según el total que toca pagar.
 * Con `aiUrl`, primero la lee el servidor con IA (más preciso con apps de bancos); si no responde o le falta
 * algún dato, se completa con el OCR del navegador.
 */
export function useReceipt(total: number, aiUrl?: string) {
  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState<State>("idle");
  const [pct, setPct] = useState(0);
  const [scan, setScan] = useState<ReceiptScan | null>(null);
  const scanId = useRef(0);
  // La imagen comprimida se guarda: la IA firma su lectura para estos bytes exactos.
  const [blob, setBlob] = useState<Blob | null>(null);
  const [aiToken, setAiToken] = useState<string | null>(null);

  async function pick(selected: File | null | undefined) {
    if (!selected) return;
    const id = ++scanId.current;
    const current = () => id === scanId.current;
    setFile(selected);
    setScan(null);
    setBlob(null);
    setAiToken(null);
    setPct(0);
    setState("reading");
    try {
      let ai: AiResult["reading"] = null;
      if (aiUrl) {
        const small = await compressImage(selected);
        if (!current()) return;
        setBlob(small);
        setPct(15);
        const form = new FormData();
        form.set("receipt", small, "captura.jpg");
        const answer = await api<AiResult>(aiUrl, { form }).catch(() => null);
        if (!current()) return;
        ai = answer?.reading ?? null;
        setAiToken(answer?.token ?? null);
      }
      const fromAi: ReceiptScan = { operationNumber: ai?.operationNumber ?? null, amounts: ai?.amountCents ? [{ cents: ai.amountCents, trust: "sure" }] : [] };
      // Si la IA leyó todo, no hace falta el OCR del navegador.
      const result =
        fromAi.operationNumber && fromAi.amounts.length
          ? fromAi
          : await scanReceipt(selected, total, (p) => current() && setPct((old) => Math.max(old, p))).then((local) => ({
              operationNumber: fromAi.operationNumber ?? local.operationNumber,
              amounts: fromAi.amounts.length ? fromAi.amounts : local.amounts,
            }));
      if (!current()) return;
      setScan(result);
      setState("done");
    } catch {
      if (current()) setState("failed");
    }
  }

  const operationNumber = scan?.operationNumber ?? "";
  // Se recalcula si cambia el total (por ejemplo, al agregar un invitado): no hace falta volver a leer.
  const amountCents = scan ? resolveAmount(scan.amounts, total) : null;
  return {
    file,
    state,
    pct,
    operationNumber,
    amountCents,
    mismatch: amountCents !== null && amountCents !== total,
    ready: state === "done" && !!operationNumber && amountCents === total,
    pick,
    aiToken,
    compressed: async () => blob ?? compressImage(file!),
  };
}

export function ReceiptField({ receipt: r, total, error, mismatchHint }: { receipt: ReturnType<typeof useReceipt>; total: number; error?: string; mismatchHint: string }) {
  const preview = useMemo(() => (r.file ? URL.createObjectURL(r.file) : null), [r.file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);
  const missing = [!r.operationNumber && "el número de operación", r.amountCents === null && "el monto"].filter(Boolean).join(" ni ");

  return (
    <div className="space-y-3">
      <label
        htmlFor="receipt"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const dropped = e.dataTransfer.files[0];
          if (dropped?.type.startsWith("image/")) r.pick(dropped);
        }}
        className={cn(
          "flex cursor-pointer items-center gap-4 rounded-3xl border-2 border-dashed p-4 transition hover:border-primary hover:bg-primary-soft has-focus-visible:outline-3 has-focus-visible:outline-primary",
          error ? "border-bad" : r.ready ? "border-solid border-primary bg-primary-soft" : "border-border-strong",
        )}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Vista previa de tu captura" className="h-24 w-16 shrink-0 animate-pop rounded-xl border object-cover object-top" />
        ) : (
          <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-ok">
            <ImageUp className="size-7" aria-hidden />
          </span>
        )}
        <span className="min-w-0">
          <span className="block font-bold">{r.file ? "Cambiar captura" : "Elegir captura del pago"}</span>
          <span className="text-sm text-muted-fg">Leemos el número de operación y el monto por ti.</span>
        </span>
        <input
          id="receipt"
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            r.pick(e.target.files?.[0]);
            e.target.value = ""; // permite volver a elegir la misma captura
          }}
        />
      </label>
      {error && <p className="text-sm font-medium text-bad">{error}</p>}

      {r.state === "reading" && (
        <div className="space-y-2 rounded-2xl bg-muted p-4" aria-live="polite">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Loader2 className="size-4 animate-spin text-primary" aria-hidden /> Leyendo tu captura…
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-card">
            <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${Math.max(r.pct, 6)}%` }} />
          </div>
        </div>
      )}
      {r.state === "failed" && (
        <Alert tone="bad">
          No pudimos abrir el lector de capturas. Revisa tu internet.{" "}
          <button type="button" className="inline-flex items-center gap-1 font-bold underline" onClick={() => r.pick(r.file)}>
            <RotateCcw className="size-3.5" aria-hidden /> Volver a intentar
          </button>
        </Alert>
      )}
      {r.state === "done" && missing && (
        <Alert tone="warn">No pudimos leer {missing}. Sube la captura original y completa de tu Yape o Plin, sin recortes ni fotos a la pantalla.</Alert>
      )}
      {r.mismatch && (
        <Alert tone="bad">
          Leímos {formatMoney(r.amountCents!)} en tu captura, pero el total es {formatMoney(total)}. {mismatchHint}
        </Alert>
      )}

      {r.state === "done" && (
        <dl className="grid animate-rise grid-cols-2 gap-3">
          {[
            { id: "operationNumber", label: "N.º de operación", value: r.operationNumber, ok: !!r.operationNumber },
            { id: "receiptAmount", label: "Monto pagado", value: r.amountCents === null ? "" : formatMoney(r.amountCents), ok: r.amountCents === total },
          ].map((d) => (
            <div key={d.id} className={cn("rounded-2xl p-3", d.ok ? "bg-primary-soft" : "bg-muted")}>
              <dt className="text-xs font-semibold text-muted-fg">{d.label}</dt>
              <dd id={d.id} className="mt-0.5 flex items-center justify-between gap-2 font-bold tabular">
                <span className="truncate">{d.value || "No se leyó"}</span>
                {d.ok && <CheckCircle2 className="size-5 shrink-0 text-ok" aria-label="Correcto" />}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
