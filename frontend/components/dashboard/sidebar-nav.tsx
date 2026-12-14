"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, CreditCard, LayoutDashboard, Receipt, Wallet } from "lucide-react";
import { cn } from "@/lib/cn";

const ITEMS = [
  { href: "/dashboard", label: "Resumen", Icon: LayoutDashboard, exact: true },
  { href: "/dashboard/events", label: "Eventos", Icon: CalendarDays },
  { href: "/dashboard/payments", label: "Pagos", Icon: Receipt, badge: "pending" as const },
  { href: "/dashboard/payment-methods", label: "Yape / Plin", Icon: Wallet },
  { href: "/dashboard/billing", label: "Plan", Icon: CreditCard },
];

export function SidebarNav({ organizerName, pendingPayments }: { organizerName: string; pendingPayments: number }) {
  const pathname = usePathname();
  const isActive = (href: string, exact?: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <>
      {/* Escritorio */}
      <aside className="hidden w-60 shrink-0 border-r border-border lg:block">
        <div className="sticky top-16 space-y-1 p-4">
          <p className="truncate px-3 pb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">{organizerName}</p>
          <nav aria-label="Panel del organizador" className="space-y-0.5">
            {ITEMS.map(({ href, label, Icon, exact, badge }) => (
              <Link
                key={href}
                href={href}
                aria-current={isActive(href, exact) ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                  isActive(href, exact) ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden />
                <span className="flex-1">{label}</span>
                {badge && pendingPayments > 0 && (
                  <span className="tabular rounded-full bg-warning-soft px-1.5 text-xs font-medium text-warning" aria-label={`${pendingPayments} pagos pendientes`}>
                    {pendingPayments}
                  </span>
                )}
              </Link>
            ))}
          </nav>
        </div>
      </aside>
      {/* Móvil / tablet */}
      <nav aria-label="Panel del organizador" className="sticky top-16 z-30 -mx-0 overflow-x-auto border-b border-border bg-background lg:hidden">
        <ul className="flex min-w-max gap-1 px-4 py-2">
          {ITEMS.map(({ href, label, Icon, exact, badge }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={isActive(href, exact) ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm",
                  isActive(href, exact) ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden />
                {label}
                {badge && pendingPayments > 0 && <span className="tabular rounded-full bg-warning-soft px-1.5 text-xs text-warning">{pendingPayments}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
