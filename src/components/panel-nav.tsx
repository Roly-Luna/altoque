"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "./ui";

const LINKS = [
  { href: "/panel", label: "Eventos" },
  { href: "/panel/torneos", label: "Torneos" },
  { href: "/panel/finanzas", label: "Finanzas" },
  { href: "/panel/cobros", label: "Cobros" },
];

export function PanelNav() {
  const path = usePathname();
  return (
    <nav aria-label="Panel" className="order-last flex w-full items-center gap-1 pb-2 sm:order-none sm:ml-auto sm:w-auto sm:pb-0">
      {LINKS.map((l) => {
        const active = l.href === "/panel" ? path === "/panel" || path.startsWith("/panel/eventos") : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={cn("flex-1 rounded-lg px-3 py-1.5 text-center text-sm font-medium sm:flex-none", active ? "bg-muted text-fg" : "text-muted-fg hover:text-fg")}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
