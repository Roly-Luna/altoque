"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bug, CalendarDays, ChartColumn, Crown, Settings, ShieldCheck, Trophy, Users, Wallet, type LucideIcon } from "lucide-react";
import { cn } from "./ui";

interface Item {
  href: string;
  label: string;
  /** Nombre corto para las pestañas del celular. */
  short?: string;
  icon: LucideIcon;
  /** Otras rutas que también marcan esta sección. */
  also?: string;
  exact?: boolean;
}

const MENUS: Record<"panel" | "admin", Item[]> = {
  panel: [
    { href: "/panel", label: "Versus", icon: CalendarDays, also: "/panel/eventos", exact: true },
    { href: "/panel/torneos", label: "Torneos", icon: Trophy },
    { href: "/panel/finanzas", label: "Finanzas", icon: ChartColumn },
    { href: "/panel/cobros", label: "Cobros", icon: Wallet },
    { href: "/panel/plan", label: "Mi plan", icon: Crown },
  ],
  admin: [
    { href: "/admin/metricas", label: "Métricas", icon: ChartColumn },
    { href: "/admin", label: "Pagos", icon: ShieldCheck, exact: true },
    { href: "/admin/organizadores", label: "Organizadores", short: "Cuentas", icon: Users },
    { href: "/admin/versus", label: "Versus y torneos", short: "Versus", icon: CalendarDays },
    { href: "/admin/errores", label: "Errores", icon: Bug },
    { href: "/admin/ajustes", label: "Ajustes", icon: Settings },
  ],
};

/** Barra lateral en escritorio y pestañas abajo en el celular, al alcance del pulgar. */
export function PanelNav({ menu, place, errors = 0 }: { menu: "panel" | "admin"; place: "side" | "bottom"; /** Errores pendientes: distintivo en «Errores». */ errors?: number }) {
  const path = usePathname();
  const side = place === "side";
  return (
    <nav
      aria-label={menu === "panel" ? "Panel" : "Administración"}
      className={side ? "flex flex-col gap-1" : "pb-safe fixed inset-x-0 bottom-0 z-30 flex border-t bg-card/95 backdrop-blur-md lg:hidden"}
    >
      {MENUS[menu].map(({ href, label, short, icon: Icon, also, exact }) => {
        const active = path === href || (!exact && path.startsWith(href)) || (!!also && path.startsWith(also));
        const badge = href === "/admin/errores" ? errors : 0;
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
            <span className={cn("relative", !side && "rounded-full px-4 py-1 transition", !side && active && "animate-pop bg-primary-soft")}>
              <Icon className="size-5" aria-hidden />
              {badge > 0 && !side && <span className="absolute right-2.5 top-0.5 size-2.5 rounded-full border-2 border-card bg-bad" aria-hidden />}
            </span>
            <span className="max-w-full truncate">{side ? label : (short ?? label)}</span>
            {badge > 0 && (
              <span className={side ? "ml-auto rounded-full bg-bad-soft px-2 py-0.5 text-xs font-bold text-bad" : "sr-only"}>
                {badge > 99 ? "99+" : badge}
                <span className="sr-only"> pendientes</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
