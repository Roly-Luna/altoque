"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ChartColumn, Crown, Settings, ShieldCheck, Trophy, Users, Wallet, type LucideIcon } from "lucide-react";
import { cn } from "./ui";

interface Item {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Otras rutas que también marcan esta sección. */
  also?: string;
  exact?: boolean;
}

const MENUS: Record<"panel" | "admin", Item[]> = {
  panel: [
    { href: "/panel", label: "Eventos", icon: CalendarDays, also: "/panel/eventos", exact: true },
    { href: "/panel/torneos", label: "Torneos", icon: Trophy },
    { href: "/panel/finanzas", label: "Finanzas", icon: ChartColumn },
    { href: "/panel/cobros", label: "Cobros", icon: Wallet },
    { href: "/panel/plan", label: "Mi plan", icon: Crown },
  ],
  admin: [
    { href: "/admin", label: "Pagos", icon: ShieldCheck, exact: true },
    { href: "/admin/organizadores", label: "Organizadores", icon: Users },
    { href: "/admin/ajustes", label: "Ajustes", icon: Settings },
  ],
};

/** Barra lateral en escritorio y pestañas abajo en el celular, al alcance del pulgar. */
export function PanelNav({ menu, place }: { menu: "panel" | "admin"; place: "side" | "bottom" }) {
  const path = usePathname();
  const side = place === "side";
  return (
    <nav
      aria-label={menu === "panel" ? "Panel" : "Administración"}
      className={side ? "flex flex-col gap-1" : "pb-safe fixed inset-x-0 bottom-0 z-30 flex border-t bg-card/95 backdrop-blur-md lg:hidden"}
    >
      {MENUS[menu].map(({ href, label, icon: Icon, also, exact }) => {
        const active = path === href || (!exact && path.startsWith(href)) || (!!also && path.startsWith(also));
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "font-semibold transition",
              side
                ? cn("flex items-center gap-3 rounded-2xl px-4 py-3", active ? "bg-primary text-primary-fg shadow-card" : "text-muted-fg hover:bg-muted hover:text-fg")
                : cn("flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 pb-2 pt-2 text-[11px]", active ? "text-primary" : "text-muted-fg"),
            )}
          >
            <span className={cn(!side && "rounded-full px-4 py-1 transition", !side && active && "animate-pop bg-primary-soft")}>
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="truncate">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
