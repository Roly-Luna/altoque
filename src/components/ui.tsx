import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { twMerge } from "tailwind-merge";
import { AlertCircle, ArrowLeft, CheckCircle2, Info, Loader2, type LucideIcon } from "lucide-react";
import { Rich } from "./rich";

/** Une clases; si dos chocan (px-5 y px-0), gana la última. */
export function cn(...classes: (string | false | null | undefined)[]) {
  return twMerge(classes.filter(Boolean));
}

type Variant = "primary" | "outline" | "ghost" | "danger" | "lime";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-primary-fg shadow-card hover:bg-primary-hover hover:shadow-lift",
  lime: "bg-lime text-lime-fg shadow-card hover:brightness-105 hover:shadow-lift",
  outline: "border border-border-strong bg-card hover:border-primary hover:bg-primary-soft",
  ghost: "hover:bg-muted",
  danger: "border border-bad/40 text-bad hover:bg-bad-soft",
};
const SIZES: Record<Size, string> = {
  sm: "h-9 gap-1.5 px-3.5 text-sm",
  md: "h-11 gap-2 px-5 text-[15px]",
  lg: "h-13 gap-2 px-6 text-base",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center whitespace-nowrap rounded-full font-bold transition duration-150 active:scale-[0.97]",
    "disabled:pointer-events-none disabled:opacity-50",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

export function Button({
  variant,
  size,
  loading,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size; loading?: boolean }) {
  return (
    <button type={type} className={buttonClasses(variant, size, className)} disabled={disabled || loading} {...props}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}

const inputBase =
  "w-full rounded-xl border border-border-strong bg-card px-3.5 text-base transition placeholder:text-muted-fg/80 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/20 aria-invalid:border-bad disabled:bg-muted disabled:text-muted-fg";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(inputBase, "h-12", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(inputBase, "min-h-20 py-2", className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(inputBase, "h-12", className)} {...props} />;
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-sm font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="flex items-center gap-1.5 text-sm font-medium text-bad">
          <AlertCircle className="size-4 shrink-0" aria-hidden />
          {error}
        </p>
      ) : hint ? (
        <p className="text-sm text-muted-fg">{hint}</p>
      ) : null}
    </div>
  );
}

export function Alert({ tone = "info", children, className }: { tone?: "info" | "ok" | "warn" | "bad"; children: ReactNode; className?: string }) {
  const styles = {
    info: "bg-sky-soft text-sky",
    ok: "bg-ok-soft text-ok",
    warn: "bg-warn-soft text-warn",
    bad: "bg-bad-soft text-bad",
  }[tone];
  const Icon = tone === "ok" ? CheckCircle2 : tone === "info" ? Info : AlertCircle;
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={cn("flex animate-rise gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium", styles, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">{typeof children === "string" ? <Rich text={children} strong="font-extrabold" /> : children}</div>
    </div>
  );
}

export function StatusBadge({ status }: { status: "PENDING" | "APPROVED" | "REJECTED" | "OPEN" | "CLOSED" | "CANCELED" | "FINISHED" }) {
  const map = {
    PENDING: ["Por validar", "bg-warn-soft text-warn"],
    APPROVED: ["Pagado", "bg-ok-soft text-ok"],
    REJECTED: ["Rechazado", "bg-bad-soft text-bad"],
    OPEN: ["Abierto", "bg-ok-soft text-ok"],
    CLOSED: ["Cerrado", "bg-muted text-muted-fg"],
    CANCELED: ["Cancelado", "bg-bad-soft text-bad"],
    FINISHED: ["Finalizado", "bg-muted text-muted-fg"],
  } as const;
  const [label, style] = map[status];
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold", style)}>{label}</span>;
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("surface p-5", className)} {...props} />;
}

export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label} className="h-2.5 overflow-hidden rounded-full bg-muted">
      <div className={cn("h-full origin-left animate-grow-x rounded-full", pct >= 100 ? "bg-lime" : "bg-primary")} style={{ width: `${pct}%` }} />
    </div>
  );
}

export type Tone = "green" | "sky" | "sun" | "violet" | "bad";
export const TONES: Record<Tone, string> = {
  green: "bg-primary-soft text-ok",
  sky: "bg-sky-soft text-sky",
  sun: "bg-warn-soft text-warn",
  violet: "bg-violet-soft text-violet",
  bad: "bg-bad-soft text-bad",
};

export function IconTile({ icon: Icon, tone = "green", className }: { icon: LucideIcon; tone?: Tone; className?: string }) {
  return (
    <span className={cn("inline-flex size-11 shrink-0 items-center justify-center rounded-2xl", TONES[tone], className)}>
      <Icon className="size-5.5" aria-hidden />
    </span>
  );
}

/** Dato con ícono y color: el mismo color significa lo mismo en toda la app. */
export function Stat({ icon, label, value, tone = "green", className }: { icon: LucideIcon; label: string; value: ReactNode; tone?: Tone; className?: string }) {
  return (
    <div className={cn("surface flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center sm:gap-3.5 sm:p-5", className)}>
      <IconTile icon={icon} tone={tone} className="size-9 rounded-xl sm:size-11 sm:rounded-2xl" />
      <div className="min-w-0">
        <p className="font-display truncate text-lg font-bold tabular leading-tight sm:text-2xl">{value}</p>
        <p className="text-xs font-medium text-muted-fg sm:text-sm">{label}</p>
      </div>
    </div>
  );
}

export function PageHeader({ title, text, back, children }: { title: ReactNode; text?: ReactNode; back?: { href: string; label: string }; children?: ReactNode }) {
  return (
    <header className="space-y-3">
      {back && (
        <Link href={back.href} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-fg transition hover:-translate-x-0.5 hover:text-primary">
          <ArrowLeft className="size-4" aria-hidden /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold text-balance sm:text-3xl">{title}</h1>
          {text && <div className="mt-1 max-w-2xl text-muted-fg">{typeof text === "string" ? <Rich text={text} /> : text}</div>}
        </div>
        {children}
      </div>
    </header>
  );
}

/** Botón grande de acción: ícono con color, qué hace y para qué sirve. */
export const actionClasses = (danger?: boolean) =>
  cn(
    "surface surface-link flex w-full min-w-0 flex-col items-start gap-2 p-3 text-left sm:flex-row sm:items-center sm:gap-3 disabled:pointer-events-none disabled:opacity-50",
    danger && "border-bad/30 hover:border-bad/60 hover:bg-bad-soft",
  );

export function ActionBody({ icon, tone, label, help }: { icon: LucideIcon; tone?: Tone; label: string; help: string }) {
  return (
    <>
      <IconTile icon={icon} tone={tone} className="size-10 rounded-xl" />
      <span className="min-w-0">
        <span className={cn("block font-bold leading-tight", tone === "bad" && "text-bad")}>{label}</span>
        <span className="block text-sm leading-tight text-muted-fg">{help}</span>
      </span>
    </>
  );
}

/** Datos separados y con ícono: se entienden de un vistazo. */
export function InfoGrid({ items, className }: { items: { icon: LucideIcon; tone?: Tone; label: string; value: ReactNode; detail?: ReactNode }[]; className?: string }) {
  return (
    <dl className={cn("stagger grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {items.map((d) => (
        <div key={d.label} className="surface flex items-center gap-3 p-3.5 text-fg">
          <IconTile icon={d.icon} tone={d.tone} />
          <div className="min-w-0">
            <dt className="text-sm font-medium text-muted-fg">{d.label}</dt>
            <dd className="font-bold leading-snug">{d.value}</dd>
            {d.detail && <dd className="text-sm leading-snug text-muted-fg">{d.detail}</dd>}
          </div>
        </div>
      ))}
    </dl>
  );
}

/** Interruptor con explicación. */
export function Switch({ checked, onChange, label, help, disabled }: { checked: boolean; onChange: (on: boolean) => void; label: ReactNode; help: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition disabled:opacity-60", checked ? "border-primary bg-primary-soft" : "hover:border-border-strong")}
    >
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{label}</span>
        <span className="block text-sm text-muted-fg">{help}</span>
      </span>
      <span aria-hidden className={cn("relative h-7 w-12 shrink-0 rounded-full transition", checked ? "bg-primary" : "bg-border-strong")}>
        <span className={cn("absolute top-1 size-5 rounded-full bg-white shadow transition-all", checked ? "left-6" : "left-1")} />
      </span>
    </button>
  );
}

/** Pantalla vacía que dice qué hacer después. */
export function EmptyState({ icon, tone, title, text, children }: { icon: LucideIcon; tone?: Tone; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="surface flex flex-col items-center gap-2 border-dashed px-5 py-10 text-center">
      <IconTile icon={icon} tone={tone} className="mb-1 size-14 animate-pop rounded-3xl" />
      <p className="font-display text-lg font-bold">{title}</p>
      <p className="max-w-sm text-muted-fg">{text}</p>
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}
