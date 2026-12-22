import type { Metadata } from "next";
import { Gift } from "lucide-react";
import { getSettings, planPrices } from "@/server/plans";
import { PlanCards } from "@/components/plan-cards";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { ButtonLink } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Precios", description: "Prueba gratis. Después, plan mensual o pases por versus y por torneo." };

export default async function PricingPage() {
  const prices = planPrices(await getSettings());
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6">
        <header className="text-center">
          <p className="inline-flex animate-pop items-center gap-2 rounded-full bg-lime px-4 py-1.5 text-sm font-extrabold text-lime-fg">
            <Gift className="size-4" aria-hidden /> Prueba gratis
          </p>
          <h1 className="mt-4 text-4xl font-extrabold text-balance sm:text-5xl">Prueba gratis. Después, tú eliges</h1>
          <p className="mx-auto mt-3 max-w-xl text-lg text-muted-fg">Tus jugadores nunca pagan por usar Al Toque Deportes, y no cobramos comisión por sus inscripciones.</p>
        </header>
        <PlanCards
          prices={prices}
          action={(plan) => (
            <ButtonLink href="/ingresar?crear=1" variant={plan === "MONTH" ? "primary" : "outline"} className="w-full">
              Empezar gratis
            </ButtonLink>
          )}
        />
        <p className="text-center text-sm text-muted-fg">Se paga por Yape o Plin, sin tarjeta y sin cobros automáticos.</p>
      </main>
      <SiteFooter />
    </>
  );
}
