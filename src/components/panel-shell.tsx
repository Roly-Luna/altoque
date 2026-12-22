import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeftRight, CircleHelp } from "lucide-react";
import type { Organizer } from "@/server/session";
import { Logo } from "./logo";
import { LogoutButton } from "./logout-button";
import { PanelNav } from "./panel-nav";
import { ThemeToggle } from "./theme-toggle";

/** Estructura del panel del organizador y de la administración. */
export function PanelShell({ organizer, menu, banner, errors, children }: { organizer: Organizer; menu: "panel" | "admin"; banner?: ReactNode; errors?: number; children: ReactNode }) {
  const other = menu === "panel" ? { href: "/admin", label: "Administrar Al Toque Fútbol" } : { href: "/panel", label: "Ir a mi panel" };
  const home = menu === "panel" ? "/panel" : "/admin";
  const small = "flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold text-muted-fg transition hover:bg-muted hover:text-fg";
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-card p-4 lg:flex">
        <div className="px-3 py-3">
          <Logo href={home} />
        </div>
        <div className="mt-4">
          <PanelNav menu={menu} place="side" errors={errors} />
        </div>
        <div className="mt-auto space-y-1">
          {organizer.is_owner && (
            <Link href={other.href} className={small}>
              <ArrowLeftRight className="size-5" aria-hidden /> {other.label}
            </Link>
          )}
          <Link href="/ayuda" className={small}>
            <CircleHelp className="size-5" aria-hidden /> Ayuda
          </Link>
          <div className="flex items-center gap-1 border-t pt-3">
            <div className="min-w-0 flex-1 px-3">
              <p className="truncate text-sm font-bold">{organizer.name}</p>
              <p className="truncate text-xs text-muted-fg">{organizer.email}</p>
            </div>
            <ThemeToggle />
            <LogoutButton />
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-bg/85 px-4 backdrop-blur-md lg:hidden">
          <Logo href={home} />
          <div className="flex items-center">
            {organizer.is_owner && (
              <Link href={other.href} aria-label={other.label} title={other.label} className="rounded-full p-2.5 text-muted-fg hover:bg-muted">
                <ArrowLeftRight className="size-5" aria-hidden />
              </Link>
            )}
            <Link href="/ayuda" aria-label="Ayuda" title="Ayuda" className="rounded-full p-2.5 text-muted-fg hover:bg-muted">
              <CircleHelp className="size-5" aria-hidden />
            </Link>
            <ThemeToggle />
            <LogoutButton />
          </div>
        </header>
        {banner}
        <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">{children}</main>
      </div>
      <PanelNav menu={menu} place="bottom" errors={errors} />
    </div>
  );
}
