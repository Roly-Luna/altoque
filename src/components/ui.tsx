import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, Loader2 } from "lucide-react";

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

type Variant = "primary" | "outline" | "ghost" | "danger" | "lime";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-primary-fg hover:bg-primary-hover",
  lime: "bg-lime text-lime-fg hover:brightness-95",
  outline: "border border-border-strong bg-bg hover:bg-muted",
  ghost: "hover:bg-muted",
  danger: "border border-bad/40 text-bad hover:bg-bad-soft",
};
const SIZES: Record<Size, string> = {
  sm: "h-8 gap-1.5 px-3 text-sm",
  md: "h-10 gap-2 px-4 text-sm",
  lg: "h-12 gap-2 px-5 text-base",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(
    "inline-flex items-center justify-center whitespace-nowrap rounded-lg font-semibold transition",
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
  "w-full rounded-lg border border-border-strong bg-bg px-3 text-[15px] placeholder:text-muted-fg/70 focus:border-primary focus:outline-none aria-invalid:border-bad";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(inputBase, "h-11", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(inputBase, "min-h-20 py-2", className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(inputBase, "h-11", className)} {...props} />;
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
      <label htmlFor={htmlFor} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="text-sm text-bad">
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
    info: "bg-muted text-fg",
    ok: "bg-ok-soft text-ok",
    warn: "bg-warn-soft text-warn",
    bad: "bg-bad-soft text-bad",
  }[tone];
  const Icon = tone === "ok" ? CheckCircle2 : tone === "info" ? Info : AlertCircle;
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={cn("flex gap-2.5 rounded-lg px-3.5 py-3 text-sm", styles, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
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
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold", style)}>{label}</span>;
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-xl border bg-bg p-4", className)} {...props} />;
}

export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label} className="h-2 overflow-hidden rounded-full bg-muted">
      <div className={cn("h-full rounded-full", pct >= 100 ? "bg-bad" : "bg-primary")} style={{ width: `${pct}%` }} />
    </div>
  );
}
