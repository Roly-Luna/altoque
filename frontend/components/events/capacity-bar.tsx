import { cn } from "@/lib/cn";

/** Ocupación de cupos con texto accesible (no depende solo del color). */
export function CapacityBar({ taken, max, className }: { taken: number; max: number; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((taken / max) * 100)) : 0;
  const full = taken >= max;
  return (
    <div className={cn("space-y-1.5", className)}>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-subtle"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={taken}
        aria-label={`${taken} de ${max} cupos ocupados`}
      >
        <div className={cn("h-full rounded-full", full ? "bg-warning" : "bg-chart-1")} style={{ width: `${pct}%` }} />
      </div>
      <p className="tabular text-xs text-muted-foreground">
        {taken} de {max} cupos ocupados
      </p>
    </div>
  );
}
