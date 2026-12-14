import Link from "next/link";
import { cn } from "@/lib/cn";

const FILTERS = [
  { value: "PENDING", label: "Por revisar" },
  { value: "APPROVED", label: "Aprobados" },
  { value: "REJECTED", label: "Rechazados" },
  { value: "REFUNDED", label: "Reembolsados" },
  { value: "ALL", label: "Todos" },
];

export function PaymentFilters({ base, current, counts }: { base: string; current: string; counts: Record<string, number> }) {
  return (
    <nav aria-label="Filtrar pagos" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
      <ul className="flex min-w-max gap-1">
        {FILTERS.map((f) => (
          <li key={f.value}>
            <Link
              href={`${base}?status=${f.value}`}
              aria-current={current === f.value ? "page" : undefined}
              className={cn("inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm", current === f.value ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
            >
              {f.label}
              <span className="tabular text-xs opacity-70">{f.value === "ALL" ? Object.values(counts).reduce((a, b) => a + b, 0) : (counts[f.value] ?? 0)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
