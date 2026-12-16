"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "./ui";

const LINKS = [
  { href: "/panel", label: "Eventos" },
  { href: "/panel/cobros", label: "Cobros" },
];

export function PanelNav() {
  const path = usePathname();
  return (
    <nav aria-label="Panel" className="flex items-center gap-1">
      {LINKS.map((l) => {
        const active = l.href === "/panel" ? path === "/panel" || path.startsWith("/panel/eventos") : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={cn("rounded-lg px-3 py-1.5 text-sm font-medium", active ? "bg-muted text-fg" : "text-muted-fg hover:text-fg")}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
