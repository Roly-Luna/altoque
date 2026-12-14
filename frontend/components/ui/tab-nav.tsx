"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

export interface TabItem {
  href: string;
  label: string;
  exact?: boolean;
  count?: number;
}

/** Navegación por pestañas basada en rutas (estado activo según la URL). */
export function TabNav({ items, className }: { items: TabItem[]; className?: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Secciones" className={cn("-mx-4 overflow-x-auto border-b border-border px-4 sm:mx-0 sm:px-0", className)}>
      <ul className="flex min-w-max gap-1">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition-colors",
                  active ? "border-primary font-medium text-foreground dark:border-success" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
                {item.count !== undefined && item.count > 0 && (
                  <span className="tabular rounded-full bg-warning-soft px-1.5 text-xs font-medium text-warning">{item.count}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
