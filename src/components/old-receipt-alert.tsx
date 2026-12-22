import { TriangleAlert } from "lucide-react";
import { toLimaParts } from "@/lib/format";
import { cn } from "./ui";

const base = { timeZone: "America/Lima", day: "numeric", month: "short" } as const;
const sameYear = new Intl.DateTimeFormat("es-PE", base);
const withYear = new Intl.DateTimeFormat("es-PE", { ...base, year: "numeric" });
const clock = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", hour: "numeric", minute: "2-digit", hour12: true });

/** «21 dic | 2:39 p. m.»: día y hora separados por una barra. */
export function formatMoment(date: string, year = false) {
  return `${(year ? withYear : sameYear).format(new Date(date)).replace(/\./g, "")} | ${clock.format(new Date(date))}`;
}

/** Fecha del pago. Lleva el año si no es el del envío: «21 dic» de otro año parecería de hoy. */
export function formatPaidAt(paidAt: string, sentAt: string) {
  const other = toLimaParts(paidAt).date.slice(0, 4) !== toLimaParts(sentAt).date.slice(0, 4);
  return formatMoment(paidAt, other);
}

/** Días de calendario (hora de Lima) entre el pago y el envío de la captura. */
export function daysBeforeSending(paidAt: string, sentAt: string) {
  return Math.round((Date.parse(toLimaParts(sentAt).date) - Date.parse(toLimaParts(paidAt).date)) / 86_400_000);
}

/** Aviso en rojo para quien organiza: el pago de la captura es de un día anterior al envío. */
export function OldReceiptAlert({ paidAt, sentAt, beforeEvent, className }: { paidAt: string; sentAt: string; beforeEvent: boolean; className?: string }) {
  const days = daysBeforeSending(paidAt, sentAt);
  return (
    <div role="note" className={cn("flex gap-3 rounded-2xl border border-bad/40 bg-bad-soft p-4 text-sm text-bad", className)}>
      <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0 space-y-1">
        <p className="text-base font-extrabold leading-tight">Posible captura antigua o falsa</p>
        <p>
          El pago es del <strong>{formatPaidAt(paidAt, sentAt)}</strong>, <strong>{days === 1 ? "un día" : `${days} días`} antes</strong> de que enviaran la captura
          {beforeEvent && (
            <>
              {" "}
              y <strong>antes de que crearas este versus</strong>
            </>
          )}
          .
        </p>
        <p>Confirma que el pago te llegó y que no es de otro partido.</p>
      </div>
    </div>
  );
}
