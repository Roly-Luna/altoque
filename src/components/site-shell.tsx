import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { ButtonLink } from "./ui";

export function SiteHeader({ action, catalog = false }: { action?: ReactNode; catalog?: boolean }) {
  return (
    <header className="border-b">
      <div className={`mx-auto flex flex-wrap items-center justify-between gap-2 px-4 ${catalog ? "max-w-6xl py-3" : "min-h-14 max-w-3xl"}`}>
        <Logo />
        <nav aria-label="Principal" className="flex flex-wrap items-center gap-2">
          <Link href="/eventos" className="px-2 py-2 text-sm font-medium text-muted-fg hover:text-fg">
            Eventos
          </Link>
          <ThemeToggle />
          {catalog && <ButtonLink href="/ingresar" variant="outline">Ingresar</ButtonLink>}
          {action}
        </nav>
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
