"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, ImageUp, Loader2, Lock, Minus, Plus, ScanText, Undo2 } from "lucide-react";
import { Alert, Button, Field, Input, Select, cn } from "./ui";
import { api, ApiError } from "@/lib/api";
import { formatMoney, formatPhone } from "@/lib/format";
import { checkoutSchema, DOC_LABELS, DOC_TYPES, MAX_SPOTS, type PaymentMethod } from "@/lib/validators";
import { compressImage, scanReceipt } from "@/lib/receipt-image";

interface Props {
  slug: string;
  priceCents: number;
  free: number;
  holderName: string;
  organizerId: string;
  yapePhone: string | null;
  plinPhone: string | null;
  hasQr: boolean;
}

type Errors = Record<string, string>;

export function CheckoutForm({ slug, priceCents, free, holderName, organizerId, yapePhone, plinPhone, hasQr }: Props) {
  const router = useRouter();
  const maxSpots = Math.min(MAX_SPOTS, free);
  const [fullName, setFullName] = useState("");
  const [docType, setDocType] = useState<(typeof DOC_TYPES)[number]>("DNI");
  const [docNumber, setDocNumber] = useState("");
  const [spots, setSpots] = useState(1);
  const [guests, setGuests] = useState<string[]>([]);
  const [method, setMethod] = useState<PaymentMethod>(yapePhone ? "YAPE" : "PLIN");
  const [operationNumber, setOperationNumber] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [scan, setScan] = useState<{ state: "idle" | "reading" | "done" | "failed"; pct: number; amountCents: number | null }>({
    state: "idle",
    pct: 0,
    amountCents: null,
  });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const scanId = useRef(0);

  const total = priceCents * spots;
  const amountMismatch = scan.amountCents !== null && scan.amountCents !== total;
  const phone = method === "YAPE" ? yapePhone : plinPhone;
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function changeSpots(next: number) {
    const value = Math.max(1, Math.min(maxSpots, next));
    setSpots(value);
    setFormError(null);
    setGuests((g) => g.slice(0, value - 1));
  }

  async function onFile(selected: File | null) {
    if (!selected) return;
    setFile(selected);
    setFormError(null);
    setErrors((e) => ({ ...e, file: "" }));
    const id = ++scanId.current;
    setOperationNumber("");
    setScan({ state: "reading", pct: 0, amountCents: null });
    try {
      const result = await scanReceipt(selected, (pct) => id === scanId.current && setScan((s) => ({ ...s, pct })));
      if (id !== scanId.current) return;
      setOperationNumber(result.operationNumber ?? "");
      setErrors((e) => ({ ...e, operationNumber: "", receiptAmountCents: "" }));
      setScan({ state: "done", pct: 100, amountCents: result.amountCents });
    } catch {
      if (id === scanId.current) setScan({ state: "failed", pct: 0, amountCents: null });
    }
  }

  async function copyPhone() {
    if (!phone) return;
    try {
      await navigator.clipboard.writeText(phone);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* el número sigue visible para copiarlo a mano */
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const values = { fullName, docType, docNumber, spots, guests, method, operationNumber, receiptAmountCents: scan.amountCents ?? 0, acceptTerms };
    const parsed = checkoutSchema.safeParse(values);
    const next: Errors = {};
    if (!parsed.success) for (const issue of parsed.error.issues) next[issue.path.join(".")] ??= issue.message;
    if (!file) {
      next.file = "Sube la captura de tu pago";
      delete next.operationNumber;
      delete next.receiptAmountCents;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setFormError("Revisa los campos marcados.");
      return;
    }
    if (amountMismatch) {
      setFormError("El monto de tu captura no coincide con el total.");
      return;
    }

    setSending(true);
    try {
      const receipt = await compressImage(file!);
      const form = new FormData();
      form.set("fullName", fullName);
      form.set("docType", docType);
      form.set("docNumber", docNumber);
      form.set("spots", String(spots));
      for (const g of guests.slice(0, spots - 1)) form.append("guests", g);
      for (let i = guests.length; i < spots - 1; i++) form.append("guests", "");
      form.set("method", method);
      form.set("operationNumber", operationNumber);
      form.set("receiptAmountCents", String(scan.amountCents));
      form.set("acceptTerms", String(acceptTerms));
      form.set("receipt", receipt, "captura.jpg");
      const { code } = await api<{ code: string }>(`/api/e/${slug}/pagos`, { form });
      router.push(`/p/${code}`);
    } catch (error) {
      setSending(false);
      if (error instanceof ApiError) {
        setErrors(error.fields);
        setFormError(error.message);
      } else {
        setFormError("No se pudo enviar. Inténtalo de nuevo.");
      }
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      {/* 1. Datos */}
      <fieldset className="space-y-4">
        <legend className="text-base font-semibold">1. Tus datos</legend>
        <Field label="Nombre completo" htmlFor="fullName" error={errors.fullName}>
          <Input id="fullName" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} aria-invalid={!!errors.fullName} />
        </Field>
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3">
          <Field label="Documento" htmlFor="docType">
            <Select id="docType" value={docType} onChange={(e) => setDocType(e.target.value as typeof docType)}>
              {DOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {DOC_LABELS[t]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Número" htmlFor="docNumber" error={errors.docNumber}>
            <Input
              id="docNumber"
              inputMode={docType === "DNI" ? "numeric" : "text"}
              autoCapitalize="characters"
              maxLength={12}
              value={docNumber}
              onChange={(e) => setDocNumber(e.target.value.replace(/\s/g, ""))}
              aria-invalid={!!errors.docNumber}
            />
          </Field>
        </div>
      </fieldset>

      {/* 2. Cupos */}
      <fieldset className="space-y-4">
        <legend className="text-base font-semibold">2. ¿Cuántos juegan?</legend>
        <div className="flex items-center justify-between rounded-xl border p-3">
          <div>
            <p className="font-medium">{spots === 1 ? "Solo yo" : `Yo + ${spots - 1} invitado${spots > 2 ? "s" : ""}`}</p>
            <p className="text-sm text-muted-fg">
              {formatMoney(priceCents)} × {spots} = <strong className="text-fg">{formatMoney(total)}</strong>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="size-9 px-0" onClick={() => changeSpots(spots - 1)} disabled={spots <= 1} aria-label="Quitar un cupo">
              <Minus className="size-4" />
            </Button>
            <span className="w-6 text-center text-lg font-semibold tabular" aria-live="polite">
              {spots}
            </span>
            <Button variant="outline" size="sm" className="size-9 px-0" onClick={() => changeSpots(spots + 1)} disabled={spots >= maxSpots} aria-label="Agregar un cupo">
              <Plus className="size-4" />
            </Button>
          </div>
        </div>
        {errors.spots && <p className="text-sm text-bad">{errors.spots}</p>}
        {spots > 1 && (
          <div className="space-y-2">
            <p className="text-sm text-muted-fg">Nombres de tus invitados (opcional). Si lo dejas vacío figurará como «Invitado N».</p>
            {Array.from({ length: spots - 1 }, (_, i) => (
              <Input
                key={i}
                aria-label={`Nombre del invitado ${i + 1}`}
                placeholder={`Invitado ${i + 1}`}
                maxLength={60}
                value={guests[i] ?? ""}
                onChange={(e) =>
                  setGuests((g) => {
                    const copy = [...g];
                    copy[i] = e.target.value;
                    return copy;
                  })
                }
              />
            ))}
          </div>
        )}
      </fieldset>

      {/* 3. Pagar */}
      <fieldset className="space-y-4">
        <legend className="text-base font-semibold">3. Paga con Yape o Plin</legend>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Medio de pago">
          {(["YAPE", "PLIN"] as const).map((m) => {
            const available = m === "YAPE" ? !!yapePhone : !!plinPhone;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={method === m}
                disabled={!available}
                onClick={() => setMethod(m)}
                className={cn(
                  "h-12 rounded-lg border-2 font-semibold transition disabled:opacity-40",
                  method === m ? (m === "YAPE" ? "border-[#742284] bg-[#742284] text-white" : "border-[#00b5e2] bg-[#00b5e2] text-white") : "border-border-strong",
                )}
              >
                {m === "YAPE" ? "Yape" : "Plin"}
                {!available && <span className="sr-only"> (no disponible)</span>}
              </button>
            );
          })}
        </div>

        <div className="rounded-xl bg-muted p-4 text-center">
          <p className="text-sm text-muted-fg">Paga exactamente</p>
          <p className="mt-1 text-3xl font-bold tabular">{formatMoney(total)}</p>
          {phone && (
            <>
              <p className="mt-3 text-sm text-muted-fg">al {method === "YAPE" ? "Yape" : "Plin"} de {holderName}</p>
              <button type="button" onClick={copyPhone} className="mt-1 inline-flex items-center gap-2 rounded-lg px-2 py-1 text-xl font-semibold tabular hover:bg-bg">
                {formatPhone(phone)}
                {copied ? <Check className="size-4 text-ok" aria-label="Copiado" /> : <Copy className="size-4 text-muted-fg" aria-label="Copiar número" />}
              </button>
            </>
          )}
          {hasQr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/qr/${organizerId}`} alt={`QR de ${holderName}`} className="mx-auto mt-3 size-44 rounded-lg bg-white object-contain p-2" />
          )}
          <p className="mt-3 text-xs text-muted-fg">Abre tu app, paga y vuelve aquí con la captura de la operación.</p>
        </div>
      </fieldset>

      {/* 4. Comprobante */}
      <fieldset className="space-y-4">
        <legend className="text-base font-semibold">4. Sube tu captura</legend>
        <label
          htmlFor="receipt"
          className={cn(
            "flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed p-4 hover:bg-muted",
            errors.file ? "border-bad" : "border-border-strong",
          )}
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Vista previa de tu captura" className="size-16 rounded-md object-cover" />
          ) : (
            <span className="flex size-16 items-center justify-center rounded-md bg-muted">
              <ImageUp className="size-6 text-muted-fg" aria-hidden />
            </span>
          )}
          <span className="min-w-0 text-sm">
            <span className="block font-medium">{file ? "Cambiar captura" : "Elegir captura del pago"}</span>
            <span className="text-muted-fg">Leemos el número de operación y el monto automáticamente.</span>
          </span>
          <input id="receipt" type="file" accept="image/*" className="sr-only" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
        </label>
        {errors.file && <p className="text-sm text-bad">{errors.file}</p>}

        {scan.state === "reading" && (
          <p className="flex items-center gap-2 text-sm text-muted-fg" aria-live="polite">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Leyendo la captura… {scan.pct > 0 && `${scan.pct}%`}
          </p>
        )}
        {scan.state === "failed" && (
          <Alert tone="bad">
            No pudimos abrir el lector de capturas. Revisa tu internet y{" "}
            <button type="button" className="font-semibold underline" onClick={() => onFile(file)}>
              vuelve a intentarlo
            </button>
            .
          </Alert>
        )}
        {scan.state === "done" && (!operationNumber || scan.amountCents === null) && (
          <Alert tone="warn">
            No pudimos leer {[!operationNumber && "el número de operación", scan.amountCents === null && "el monto"].filter(Boolean).join(" ni ")}. Sube la captura
            original y completa de tu Yape o Plin, sin recortes ni fotos a la pantalla.
          </Alert>
        )}
        {amountMismatch && (
          <Alert tone="bad">
            Tu captura muestra {formatMoney(scan.amountCents!)}, pero el total es {formatMoney(total)}. Revisa la cantidad de jugadores o sube la captura correcta.
          </Alert>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label="N.º de operación" htmlFor="operationNumber" error={errors.operationNumber}>
            <Input id="operationNumber" readOnly placeholder="Automático" value={operationNumber} className="bg-muted font-mono" aria-invalid={!!errors.operationNumber} />
          </Field>
          <Field label="Monto pagado" htmlFor="receiptAmount" error={errors.receiptAmountCents}>
            <Input
              id="receiptAmount"
              readOnly
              placeholder="Automático"
              value={scan.amountCents === null ? "" : formatMoney(scan.amountCents)}
              className="bg-muted tabular"
              aria-invalid={amountMismatch || !!errors.receiptAmountCents}
            />
          </Field>
        </div>
        {scan.state === "done" && operationNumber && scan.amountCents === total && (
          <p className="flex items-center gap-2 text-sm text-ok" aria-live="polite">
            <ScanText className="size-4" aria-hidden /> Datos leídos de tu captura. El monto coincide.
          </p>
        )}
      </fieldset>

      {/* Condiciones y envío */}
      <div className="space-y-3 rounded-xl border p-4 text-sm">
        <p className="flex items-start gap-2">
          <Undo2 className="mt-0.5 size-4 shrink-0 text-muted-fg" aria-hidden />
          <span>
            <strong>No se hacen cambios ni devoluciones.</strong>
          </span>
        </p>
        <p className="flex items-start gap-2">
          <Lock className="mt-0.5 size-4 shrink-0 text-muted-fg" aria-hidden />
          <span>Toda la información de pago es segura: solo la ve quien organiza el evento.</span>
        </p>
        <label className="flex items-start gap-2 pt-1">
          <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} />
          <span>
            Acepto los{" "}
            <a href="/terminos" target="_blank" className="font-medium underline">
              términos y condiciones
            </a>
          </span>
        </label>
        {errors.acceptTerms && <p className="text-bad">{errors.acceptTerms}</p>}
      </div>

      {formError && <Alert tone="bad">{formError}</Alert>}

      <Button type="submit" size="lg" className="w-full" loading={sending} disabled={scan.state === "reading"}>
        Pagar {formatMoney(total)}
      </Button>
    </form>
  );
}
