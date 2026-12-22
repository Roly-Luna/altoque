import Link from "next/link";
import type { ReactNode } from "react";
import { Rich } from "./rich";
import { SiteFooter, SiteHeader } from "./site-shell";

/** Página legal: textos cortos, con títulos claros y un resumen arriba. */
export function LegalPage({ title, updated, summary, children }: { title: string; updated: string; summary: string[]; children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-10 text-[17px] leading-relaxed sm:px-6 sm:py-14 [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:font-extrabold [&_h3]:mt-5 [&_h3]:text-lg [&_h3]:font-bold [&_li]:mt-1.5 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6 [&_a]:font-semibold [&_a]:text-primary [&_a]:underline">
        <h1 className="text-4xl font-extrabold text-balance sm:text-5xl">{title}</h1>
        <p className="!mt-2 text-muted-fg">Última actualización: {updated}</p>
        <nav aria-label="Documentos legales" className="mt-4 flex flex-wrap gap-2 text-sm [&_a]:no-underline">
          <Link href="/terminos" className="rounded-full bg-muted px-4 py-2">
            Términos y condiciones
          </Link>
          <Link href="/privacidad" className="rounded-full bg-muted px-4 py-2">
            Política de privacidad
          </Link>
        </nav>
        <section aria-label="En resumen" className="mt-8 rounded-3xl bg-primary-soft p-5 sm:p-6">
          <p className="!mt-0 font-display text-lg font-extrabold">En resumen</p>
          <ul className="!list-none !pl-0">
            {summary.map((s) => (
              <li key={s} className="flex gap-2.5">
                <span aria-hidden>✅</span>
                <span>
                  <Rich text={s} />
                </span>
              </li>
            ))}
          </ul>
        </section>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}

export const CONTACT_EMAIL = "altoque.avisos@gmail.com";
