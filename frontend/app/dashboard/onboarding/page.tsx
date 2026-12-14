import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CalendarDays, Wallet, Users } from "lucide-react";
import { OnboardingForm } from "@/components/dashboard/onboarding-form";
import { getOrganizerContext, requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Empieza a organizar" };
export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const user = await requireUser("/dashboard/onboarding");
  if (await getOrganizerContext(user.id)) redirect("/dashboard");
  return (
    <div className="mx-auto max-w-xl space-y-8 py-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Empieza a organizar, {user.fullName.split(" ")[0]}</h1>
        <p className="text-muted-foreground">
          Usarás la misma cuenta para jugar y para organizar. Ponle nombre a tu grupo u organización: así lo verán los jugadores en tus eventos.
        </p>
      </div>
      <OnboardingForm />
      <ul className="space-y-3 border-t border-border pt-6 text-sm text-muted-foreground">
        <li className="flex gap-3"><CalendarDays className="size-4 shrink-0 text-chart-1" aria-hidden /> Crea eventos con cupos, precio y horario.</li>
        <li className="flex gap-3"><Wallet className="size-4 shrink-0 text-chart-1" aria-hidden /> Registra tu Yape o Plin y valida los comprobantes.</li>
        <li className="flex gap-3"><Users className="size-4 shrink-0 text-chart-1" aria-hidden /> Arma equipos, programa partidos y comparte resultados.</li>
      </ul>
    </div>
  );
}
