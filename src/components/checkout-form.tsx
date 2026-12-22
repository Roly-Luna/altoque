"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, Lock, Minus, Plus, Smartphone } from "lucide-react";
import { Alert, Button, Field, Input, cn } from "./ui";
import { trackAction } from "./metrics-beacon";
import { PayTo, type Payee } from "./pay-to";
import { ReceiptField, useReceipt } from "./receipt-reader";
import { api, ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { checkoutSchema, MAX_SPOTS, type PaymentMethod } from "@/lib/validators";

interface Props {
  slug: string;
  priceCents: number;
  free: number;
  payee: Payee;
  /** El servidor lee las capturas con IA. */
  aiReader?: boolean;
}

/** Paso numerado: al completarse, el número se vuelve un check. */
export function Step({ n, title, done, active, children }: { n: number; title: ReactNode; done: boolean; active?: boolean; children: ReactNode }) {
  return (
    <fieldset className={cn("surface min-w-0 space-y-4 p-4 transition-colors sm:p-6", active && "border-primary/50")}>
      <legend className="sr-only">
        Paso {n}: {title} {done && "(listo)"}
      </legend>
      <p className="flex items-center gap-3" aria-hidden>
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full font-extrabold transition-colors", done ? "bg-primary text-primary-fg" : "bg-lime text-lime-fg", active && "attention")}>
          {done ? <Check className="size-5 animate-pop" strokeWidth={3} /> : n}
        </span>
        <span className="font-display text-xl font-extrabold leading-tight">{title}</span>
      </p>
      {children}
    </fieldset>
  );
}

type Errors = Record<string, string>;

export function CheckoutForm({ slug, priceCents, free, payee, aiReader }: Props) {
  const router = useRouter();
  const maxSpots = Math.min(MAX_SPOTS, free);
  const [fullName, setFullName] = useState("");
  const [spots, setSpots] = useState(1);
  const [guests, setGuests] = useState<string[]>([]);
  const [method, setMethod] = useState<PaymentMethod>(payee.yapePhone ? "YAPE" : "PLIN");
  const [email, setEmail] = useState("");
  /** Quiénes juegan de arquero: 0 = quien paga, 1.. = invitados. */
  const [keepers, setKeepers] = useState<number[]>([]);
  const toggleKeeper = (i: number) => setKeepers((k) => (k.includes(i) ? k.filter((x) => x !== i) : [...k, i]));
  /** Mensaje del servidor cuando ya hay alguien con ese nombre en el evento. */
  const [sameName, setSameName] = useState<string | null>(null);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const total = priceCents * spots;
  const receipt = useReceipt(total, aiReader ? `/api/e/${slug}/captura` : undefined);
  // Métricas: cada paso se cuenta una sola vez por visita.
  const counted = useRef(new Set<string>());
  function countOnce(action: "empezo_pago" | "eligio_captura") {
    if (counted.current.has(action)) return;
    counted.current.add(action);
    trackAction(action);
  }
  const hasReceipt = !!receipt.file;
  useEffect(() => {
    if (!hasReceipt) return;
    countOnce("empezo_pago");
    countOnce("eligio_captura");
  }, [hasReceipt]);
  const person = checkoutSchema.safeParse({ fullName, email, spots: 1, method, operationNumber: "0000", receiptAmountCents: 1, acceptTerms: true });
  const label = method === "YAPE" ? "Yape" : "Plin";
  const current = !person.success ? 1 : !receipt.file ? 2 : !receipt.ready ? 3 : 4;
  const clear = (key: string) => setErrors((e) => ({ ...e, [key]: "" }));

  function changeSpots(next: number) {
    const value = Math.max(1, Math.min(maxSpots, next));
    setSpots(value);
    setFormError(null);
    setGuests((g) => g.slice(0, value - 1));
    setKeepers((k) => k.filter((i) => i < value));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    await send(false);
  }

  async function send(sameNameOk: boolean) {
    setFormError(null);
    setSameName(null);
    const values = { fullName, spots, guests, method, operationNumber: receipt.operationNumber, receiptAmountCents: receipt.amountCents ?? 0, email, acceptTerms };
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
      const first = ["fullName", "email", "file", "acceptTerms"].find((k) => next[k]);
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
      form.set("spots", String(spots));
      for (const g of guests.slice(0, spots - 1)) form.append("guests", g);
      for (let i = guests.length; i < spots - 1; i++) form.append("guests", "");
      form.set("method", method);
      form.set("operationNumber", receipt.operationNumber);
      form.set("receiptAmountCents", String(receipt.amountCents));
      form.set("email", email);
      form.set("sameNameOk", String(sameNameOk));
      for (const k of keepers) form.append("keepers", String(k));
      form.set("acceptTerms", String(acceptTerms));
      form.set("receipt", image, "captura.jpg");
      if (receipt.aiToken) form.set("aiToken", receipt.aiToken);
      const { code } = await api<{ code: string }>(`/api/e/${slug}/pagos`, { form });
      router.push(`/p/${code}`);
    } catch (error) {
      setSending(false);
      if (error instanceof ApiError && error.code === "DUPLICATE_NAME") {
        setSameName(error.message);
      } else if (error instanceof ApiError) {
        setErrors(error.fields);
        setFormError(error.message);
      } else {
        setFormError("No se pudo enviar. Inténtalo de nuevo.");
      }
    }
  }

  return (
    <form onSubmit={submit} onChange={() => countOnce("empezo_pago")} noValidate className="stagger space-y-4">
      <HowToPay holder={payee.holderName} />

      <Step n={1} title="Tus datos" done={person.success} active={current === 1}>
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
        <KeeperToggle checked={keepers.includes(0)} onChange={() => toggleKeeper(0)} label="Juego de arquero" />
        <Field label="Tu correo (opcional)" htmlFor="email" error={errors.email} hint="Te avisamos cuando confirmen tu pago.">
          <Input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="tu@correo.com"
            value={email}
            onChange={(e) => (setEmail(e.target.value), clear("email"))}
            aria-invalid={!!errors.email}
          />
        </Field>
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
            <p className="text-sm text-muted-fg">¿Cómo se llaman? Es opcional. Toca 🧤 si alguno es arquero.</p>
            {Array.from({ length: spots - 1 }, (_, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input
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
                <KeeperToggle compact checked={keepers.includes(i + 1)} onChange={() => toggleKeeper(i + 1)} label={`Invitado ${i + 1} es arquero`} />
              </div>
            ))}
          </div>
        )}
      </Step>

      <Step n={2} title={<>Paga con <strong>tu</strong> app de {label}</>} done={!!receipt.file} active={current === 2}>
        <PayTo payee={payee} total={total} method={method} onMethod={setMethod} />
        <ol className="space-y-2.5 rounded-2xl bg-muted p-4 text-[0.95rem] leading-snug">
          <PayLine n={1}>
            Abre <strong>tu app de {label}</strong> en tu celular. <strong>No cierres esta página.</strong>
          </PayLine>
          <PayLine n={2}>
            Paga <strong>{formatMoney(total)}</strong> al número de arriba{payee.qrUrl ? " o escanea el QR" : ""}.
          </PayLine>
          <PayLine n={3}>
            <strong>Toma captura</strong> de la pantalla de <strong>«pago exitoso»</strong> y vuelve aquí.
          </PayLine>
        </ol>
      </Step>

      <Step n={3} title="Sube la captura de tu pago" done={receipt.ready} active={current === 3}>
        <ReceiptField receipt={receipt} total={total} error={errors.file || errors.operationNumber} mismatchHint="Revisa cuántos juegan o sube la captura correcta." />
      </Step>

      <div className="surface space-y-4 p-4 sm:p-6">
        <ul className="space-y-2 text-sm">
          <li className="flex items-start gap-2.5">
            <Lock className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden />
            Tu captura y tu correo solo los ve quien organiza. En la lista sale tu nombre corto.
          </li>
        </ul>
        <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
          <input id="acceptTerms" type="checkbox" className="size-5 accent-[var(--primary)]" checked={acceptTerms} onChange={(e) => (setAcceptTerms(e.target.checked), clear("acceptTerms"))} />
          <span>
            Acepto los{" "}
            <a href="/terminos" target="_blank" className="font-bold text-primary underline">
              términos
            </a>{" "}
            y la{" "}
            <a href="/privacidad" target="_blank" className="font-bold text-primary underline">
              política de privacidad
            </a>
          </span>
        </label>
        {errors.acceptTerms && <p className="text-sm font-medium text-bad">{errors.acceptTerms}</p>}
        {formError && <Alert tone="bad">{formError}</Alert>}
        {sameName && (
          <div role="alert" className="space-y-3 rounded-2xl border border-warn/40 bg-warn-soft p-4 text-sm">
            <p>
              <strong>{sameName}</strong> ¿Este pago es para otra persona?
            </p>
            <p className="text-muted-fg">Si ya pagaste antes, no pagues de nuevo: tu cupo ya está separado.</p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setSameName(null);
                  document.getElementById("fullName")?.focus();
                }}
              >
                Cambiar el nombre
              </Button>
              <Button onClick={() => send(true)} loading={sending}>
                Sí, es otra persona
              </Button>
            </div>
          </div>
        )}
        <Button type="submit" size="lg" className={cn("w-full", current === 4 && !sending && "shine")} loading={sending} disabled={receipt.state === "reading"}>
          {sending ? "Enviando…" : "Enviar captura y separar mi cupo"}
        </Button>
        <p className="text-center text-sm text-muted-fg">
          Quien organiza revisa tu captura y <strong className="text-fg">te confirma el cupo</strong>.
        </p>
      </div>
    </form>
  );
}

/** Aviso de arriba: deja claro que aquí no se cobra, se paga desde el celular. */
function HowToPay({ holder }: { holder: string }) {
  const steps = [
    ["✍️", "Pon tu nombre"],
    ["📲", "Paga con tu Yape o Plin"],
    ["📸", "Sube la captura"],
  ] as const;
  return (
    <div className="surface overflow-hidden">
      <div className="flex items-start gap-3 bg-lime/25 p-4 sm:p-5">
        <span className="wiggle flex size-11 shrink-0 items-center justify-center rounded-2xl bg-lime text-lime-fg">
          <Smartphone className="size-6" aria-hidden />
        </span>
        <div>
          <h2 className="text-xl font-extrabold leading-tight">¿Cómo separo mi cupo?</h2>
          <p className="mt-1 leading-snug">
            <strong>Esta página no cobra.</strong> Pagas desde <strong>tu Yape o Plin</strong>, directo a <strong>{holder}</strong>, y aquí solo <strong>subes la captura</strong>.
          </p>
        </div>
      </div>
      <ol className="grid grid-cols-3 divide-x text-center">
        {steps.map(([emoji, text], i) => (
          <li key={text} className="flex flex-col items-center gap-1 px-2 py-3">
            <span className="animate-pop text-2xl" style={{ animationDelay: `${150 + i * 120}ms` }} aria-hidden>
              {emoji}
            </span>
            <span className="text-sm font-bold leading-tight">
              {i + 1}. {text}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function PayLine({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-fg text-xs font-extrabold text-bg">{n}</span>
      <span>{children}</span>
    </li>
  );
}

/** Marca de arquero: un botón que se prende y se apaga. */
export function KeeperToggle({ checked, onChange, label, compact }: { checked: boolean; onChange: () => void; label: string; compact?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={compact ? label : undefined}
      title={label}
      onClick={onChange}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-full border font-semibold transition active:scale-95",
        compact ? "size-12 text-xl" : "h-11 px-4 text-sm",
        checked ? "border-primary bg-primary-soft text-ok" : "border-border-strong bg-card text-muted-fg hover:border-primary",
      )}
    >
      <span aria-hidden className={cn("transition", !checked && "opacity-50 grayscale")}>
        🧤
      </span>
      {!compact && (checked ? `${label} ✓` : label)}
    </button>
  );
}
