import Link from "next/link";
import type { ReactNode } from "react";
import { CONTACT_EMAIL } from "@/lib/contact";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { ButtonLink } from "./ui";

export function SiteHeader({ action }: { action?: ReactNode }) {
  const link = "rounded-full px-3 py-2 text-sm max-[389px]:px-1.5 font-semibold text-muted-fg transition hover:bg-muted hover:text-fg";
  return (
    <header className="sticky top-0 z-30 border-b bg-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 max-[389px]:px-3 sm:px-6">
        <Logo />
        <nav aria-label="Principal" className="flex items-center gap-0.5 sm:gap-1">
          <Link href="/eventos" className={link}>
            Versus
          </Link>
          <Link href="/precios" className={`${link} hidden sm:block`}>
            Precios
          </Link>
          <Link href="/ayuda" className={`${link} hidden sm:block`}>
            Ayuda
          </Link>
          <ThemeToggle />
          {action ?? (
            <ButtonLink href="/ingresar" variant="outline" size="sm" className="ml-1 max-[389px]:ml-0 max-[389px]:px-3">
              Organizar
            </ButtonLink>
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t bg-card">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-fg sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <Logo />
          <p className="mt-1">Partidos y torneos pagados por Yape o Plin. Lima, Perú.</p>
          <p className="mt-1">
            Soporte:{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-primary underline underline-offset-4">
              {CONTACT_EMAIL}
            </a>
          </p>
        </div>
        <nav aria-label="Enlaces" className="flex flex-wrap gap-x-5 gap-y-2 font-semibold [&_a:hover]:text-primary">
          <Link href="/eventos">Versus</Link>
          <Link href="/precios">Precios</Link>
          <Link href="/ayuda">Ayuda</Link>
          <Link href="/terminos">Términos</Link>
          <Link href="/privacidad">Privacidad</Link>
        </nav>
      </div>
    </footer>
  );
}
