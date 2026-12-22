import type { Metadata } from "next";
import { Gift } from "lucide-react";
import { freeDaysText } from "@/lib/plan-status";
import { formatMoney } from "@/lib/format";
import { getSettings, planPrices } from "@/server/plans";
import { PlanCards } from "@/components/plan-cards";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { ButtonLink } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Precios", description: "Plan mensual con versus y torneos ilimitados, o pases por versus y por torneo." };

export default async function PricingPage() {
  const settings = await getSettings();
  const prices = planPrices(settings);
  const days = settings.trial_days;
  const month = formatMoney(prices.MONTH).replace(/\.00$/, "");
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl space-y-10 px-4 py-12 sm:px-6">
        <header className="text-center">
          {days > 0 && (
            <p className="inline-flex animate-pop items-center gap-2 rounded-full bg-lime px-4 py-1.5 text-sm font-extrabold text-lime-fg">
              <Gift className="size-4" aria-hidden /> {freeDaysText(days)}, sin tarjeta
            </p>
          )}
          <h1 className="mt-4 text-4xl font-extrabold text-balance sm:text-5xl">{days > 0 ? `${freeDaysText(days)}. Después, tú eliges` : "Elige cómo organizar"}</h1>
          <p className="mx-auto mt-3 max-w-xl text-xl font-bold">{month} al mes, con versus y torneos ilimitados</p>
          <p className="mx-auto mt-2 max-w-xl text-lg text-muted-fg">Tus jugadores nunca pagan por usar Al Toque Fútbol, y no cobramos comisión por sus inscripciones.</p>
        </header>
        <PlanCards
          prices={prices}
          action={(plan) => (
            <ButtonLink data-track="cta_organizar" href="/ingresar?crear=1" variant={plan === "MONTH" ? "primary" : "outline"} className="w-full">
              {days > 0 ? "Empezar gratis" : "Empezar"}
            </ButtonLink>
          )}
        />
        <p className="text-center text-sm text-muted-fg">Se paga por Yape o Plin, sin tarjeta y sin cobros automáticos. Si un precio cambia, vale solo para los pagos nuevos.</p>
      </main>
      <SiteFooter />
    </>
  );
}
