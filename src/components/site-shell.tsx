import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader({ action }: { action?: ReactNode }) {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
        <Logo />
        <div className="flex items-center gap-2">
          <Link href="/eventos" className="px-2 text-sm font-medium text-muted-fg hover:text-fg">
            Eventos
          </Link>
          <ThemeToggle />
          {action}
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted-fg">
        <span>© {new Date().getFullYear()} Al Toque · Lima, Perú</span>
        <Link href="/terminos" className="hover:text-fg">
          Términos y privacidad
        </Link>
      </div>
    </footer>
  );
}
