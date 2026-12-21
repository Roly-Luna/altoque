import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { Clock, Gift, Lock } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { planStatus } from "@/lib/plan-status";
import { PanelShell } from "@/components/panel-shell";
import { cn } from "@/components/ui";
import { DniForm } from "@/components/dni-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Panel", robots: { index: false } };

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const organizer = await requireOrganizer();
  return (
    <PanelShell organizer={organizer} menu="panel" banner={<PlanBanner plan={planStatus(organizer)} />}>
      {/* Una cuenta por persona: hasta registrar el DNI solo se ve este paso. */}
      {organizer.dni || organizer.is_owner ? children : <DniForm />}
    </PanelShell>
  );
}

function PlanBanner({ plan }: { plan: ReturnType<typeof planStatus> }) {
  const ending = plan.daysLeft <= 5;
  const left = `${plan.daysLeft} ${plan.daysLeft === 1 ? "día" : "días"}`;
  if (plan.kind === "owner" || plan.kind === "passes" || (plan.kind === "month" && !ending)) return null;
  const view = {
    trial: { icon: Gift, text: `Mes gratis: te ${plan.daysLeft === 1 ? "queda" : "quedan"} ${left}.`, link: "Ver planes", style: ending ? "bg-warn-soft text-warn" : "bg-primary-soft text-ok" },
    month: { icon: Clock, text: `Tu plan vence en ${left}.`, link: "Renovar", style: "bg-warn-soft text-warn" },
    none: { icon: Lock, text: "Tu mes gratis terminó. Tus eventos siguen activos.", link: "Elegir un plan", style: "bg-warn-soft text-warn" },
  }[plan.kind];
  return (
    <p className={cn("flex flex-wrap items-center justify-center gap-x-2 px-4 py-2 text-center text-sm font-semibold", view.style)}>
      <view.icon className="size-4" aria-hidden /> {view.text}
      <Link href="/panel/plan" className="underline underline-offset-2">
        {view.link}
      </Link>
    </p>
  );
}
