"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, Lock, Minus, Plus, Undo2 } from "lucide-react";
import { Alert, Button, Field, Input, Select, cn } from "./ui";
import { PayTo, type Payee } from "./pay-to";
import { ReceiptField, useReceipt } from "./receipt-reader";
import { api, ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { checkoutSchema, DOC_LABELS, DOC_TYPES, MAX_SPOTS, type PaymentMethod } from "@/lib/validators";

interface Props {
  slug: string;
  priceCents: number;
  free: number;
  payee: Payee;
}

/** Paso numerado: al completarse, el número se vuelve un check. */
export function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: ReactNode }) {
  return (
    <fieldset className="surface min-w-0 space-y-4 p-4 sm:p-6">
      <legend className="sr-only">
        Paso {n}: {title} {done && "(listo)"}
      </legend>
      <p className="flex items-center gap-3" aria-hidden>
        <span className={cn("flex size-8 items-center justify-center rounded-full text-sm font-extrabold transition-colors", done ? "bg-primary text-primary-fg" : "bg-lime text-lime-fg")}>
          {done ? <Check className="size-5 animate-pop" strokeWidth={3} /> : n}
        </span>
        <span className="font-display text-lg font-bold">{title}</span>
      </p>
      {children}
    </fieldset>
  );
}

type Errors = Record<string, string>;

export function CheckoutForm({ slug, priceCents, free, payee }: Props) {
  const router = useRouter();
  const maxSpots = Math.min(MAX_SPOTS, free);
  const [fullName, setFullName] = useState("");
  const [docType, setDocType] = useState<(typeof DOC_TYPES)[number]>("DNI");
  const [docNumber, setDocNumber] = useState("");
  const [spots, setSpots] = useState(1);
  const [guests, setGuests] = useState<string[]>([]);
  const [method, setMethod] = useState<PaymentMethod>(payee.yapePhone ? "YAPE" : "PLIN");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const total = priceCents * spots;
  const receipt = useReceipt(total);
  const person = checkoutSchema.safeParse({ fullName, docType, docNumber, spots: 1, method, operationNumber: "0000", receiptAmountCents: 1, acceptTerms: true });
  const clear = (key: string) => setErrors((e) => ({ ...e, [key]: "" }));

  function changeSpots(next: number) {
    const value = Math.max(1, Math.min(maxSpots, next));
    setSpots(value);
    setFormError(null);
    setGuests((g) => g.slice(0, value - 1));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const values = { fullName, docType, docNumber, spots, guests, method, operationNumber: receipt.operationNumber, receiptAmountCents: receipt.amountCents ?? 0, phone, email, acceptTerms };
    const parsed = checkoutSchema.safeParse(values);
    const next: Errors = {};
    if (!parsed.success) for (const issue of parsed.error.issues) next[issue.path.join(".")] ??= issue.message;
    if (!receipt.file) {
      next.file = "Sube la captura de tu pago";
      delete next.operationNumber;
      delete next.receiptAmountCents;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setFormError(Object.keys(next).every((k) => ["operationNumber", "receiptAmountCents"].includes(k)) ? "No pudimos leer tu captura. Sube otra más clara." : "Revisa los campos marcados en rojo.");
      const first = ["fullName", "docNumber", "file", "phone", "email", "acceptTerms"].find((k) => next[k]);
      if (first) document.getElementById(first === "file" ? "receipt" : first)?.focus();
      return;
    }
    if (receipt.mismatch) {
      setFormError("El monto de tu captura no coincide con el total.");
      return;
    }

    setSending(true);
    try {
      const image = await receipt.compressed();
      const form = new FormData();
      form.set("fullName", fullName);
      form.set("docType", docType);
      form.set("docNumber", docNumber);
      form.set("spots", String(spots));
      for (const g of guests.slice(0, spots - 1)) form.append("guests", g);
      for (let i = guests.length; i < spots - 1; i++) form.append("guests", "");
      form.set("method", method);
      form.set("operationNumber", receipt.operationNumber);
      form.set("receiptAmountCents", String(receipt.amountCents));
      form.set("phone", phone);
      form.set("email", email);
      form.set("acceptTerms", String(acceptTerms));
      form.set("receipt", image, "captura.jpg");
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
    <form onSubmit={submit} noValidate className="stagger space-y-4">
      <Step n={1} title="¿Quién juega?" done={person.success}>
        <Field label="Nombre completo" htmlFor="fullName" error={errors.fullName}>
          <Input
            id="fullName"
            autoComplete="name"
            placeholder="Carlos Ramírez"
            value={fullName}
            onChange={(e) => (setFullName(e.target.value), clear("fullName"))}
            aria-invalid={!!errors.fullName}
          />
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
              placeholder={docType === "DNI" ? "8 dígitos" : ""}
              maxLength={docType === "DNI" ? 8 : 12}
              value={docNumber}
              onChange={(e) => (setDocNumber(docType === "DNI" ? e.target.value.replace(/\D/g, "") : e.target.value.replace(/\s/g, "")), clear("docNumber"))}
              aria-invalid={!!errors.docNumber}
            />
          </Field>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted p-3 pl-4">
          <div>
            <p className="font-bold">{spots === 1 ? "Solo yo" : `Yo + ${spots - 1} invitado${spots > 2 ? "s" : ""}`}</p>
            <p className="text-sm text-muted-fg">
              {formatMoney(priceCents)} × {spots} = <strong className="text-fg">{formatMoney(total)}</strong>
            </p>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="outline" className="size-11 px-0" onClick={() => changeSpots(spots - 1)} disabled={spots <= 1} aria-label="Quitar un cupo">
              <Minus className="size-5" />
            </Button>
            <span key={spots} className="font-display w-9 animate-pop text-center text-xl font-extrabold tabular" aria-live="polite">
              {spots}
            </span>
            <Button variant="outline" className="size-11 px-0" onClick={() => changeSpots(spots + 1)} disabled={spots >= maxSpots} aria-label="Agregar un cupo">
              <Plus className="size-5" />
            </Button>
          </div>
        </div>
        {errors.spots && <p className="text-sm font-medium text-bad">{errors.spots}</p>}
        {spots > 1 && (
          <div className="space-y-2">
            <p className="text-sm text-muted-fg">¿Cómo se llaman? Es opcional.</p>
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
      </Step>

      <Step n={2} title="Paga en tu app" done={!!receipt.file}>
        <PayTo payee={payee} total={total} method={method} onMethod={setMethod} />
        <p className="text-center text-sm text-muted-fg">Abre tu app, paga, toma captura y vuelve aquí.</p>
      </Step>

      <Step n={3} title="Sube tu captura" done={receipt.ready}>
        <ReceiptField receipt={receipt} total={total} error={errors.file || errors.operationNumber} mismatchHint="Revisa cuántos juegan o sube la captura correcta." />
      </Step>

      <div className="surface space-y-4 p-4 sm:p-6">
        <div className="space-y-3">
          <p className="text-sm">
            <strong>¿Te avisamos cuando te confirmen?</strong> <span className="text-muted-fg">Opcional.</span>
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tu WhatsApp" htmlFor="phone" error={errors.phone}>
              <Input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={11}
                placeholder="987654321"
                value={phone}
                onChange={(e) => (setPhone(e.target.value.replace(/[^\d ]/g, "")), clear("phone"))}
                aria-invalid={!!errors.phone}
              />
            </Field>
            <Field label="Tu correo" htmlFor="email" error={errors.email}>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="tu@correo.com"
                value={email}
                onChange={(e) => (setEmail(e.target.value), clear("email"))}
                aria-invalid={!!errors.email}
              />
            </Field>
          </div>
        </div>
        <ul className="space-y-2 text-sm">
          <li className="flex items-start gap-2.5">
            <Undo2 className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
            <strong>No se hacen cambios ni devoluciones.</strong>
          </li>
          <li className="flex items-start gap-2.5">
            <Lock className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />
            Tus datos y tu captura solo los ve quien organiza.
          </li>
        </ul>
        <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
          <input id="acceptTerms" type="checkbox" className="size-5 accent-[var(--primary)]" checked={acceptTerms} onChange={(e) => (setAcceptTerms(e.target.checked), clear("acceptTerms"))} />
          <span>
            Acepto los{" "}
            <a href="/terminos" target="_blank" className="font-bold text-primary underline">
              términos y condiciones
            </a>
          </span>
        </label>
        {errors.acceptTerms && <p className="text-sm font-medium text-bad">{errors.acceptTerms}</p>}
        {formError && <Alert tone="bad">{formError}</Alert>}
        <Button type="submit" size="lg" className="w-full" loading={sending} disabled={receipt.state === "reading"}>
          {sending ? "Enviando…" : `Enviar mi pago de ${formatMoney(total)}`}
        </Button>
      </div>
    </form>
  );
}
