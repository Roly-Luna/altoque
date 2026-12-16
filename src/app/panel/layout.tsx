import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { requireOrganizer } from "@/server/session";
import { trialStatus } from "@/server/organizers";
import { env } from "@/server/env";
import { Logo } from "@/components/logo";
import { LogoutButton } from "@/components/logout-button";
import { PanelNav } from "@/components/panel-nav";
import { ThemeToggle } from "@/components/theme-toggle";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Panel", robots: { index: false } };

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const organizer = await requireOrganizer();
  const trial = trialStatus(organizer.trial_ends_at);
  const showTrial = env().ENFORCE_TRIAL;
  const needsPayment = !organizer.yape_phone && !organizer.plin_phone;

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-3 px-4 [&_nav]:overflow-x-auto max-sm:[&_nav_a]:px-1">
          <div className="flex h-14 items-center">
            <Logo href="/panel" />
          </div>
          <PanelNav />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <LogoutButton />
          </div>
        </div>
      </header>
      {(showTrial || needsPayment) && <div className={showTrial && trial.expired ? "bg-bad-soft text-bad" : "bg-lime/25"}>
        <p className="mx-auto max-w-3xl px-4 py-1.5 text-center text-xs font-medium">
          {showTrial && (trial.expired
            ? "Tu prueba gratuita terminó."
            : `Prueba gratis: te ${trial.daysLeft === 1 ? "queda 1 día" : `quedan ${trial.daysLeft} días`}.`)}{" "}
          {needsPayment && (
            <Link href="/panel/cobros" className="underline">
              Registra tu Yape o Plin para empezar.
            </Link>
          )}
        </p>
      </div>}
      <main className="mx-auto max-w-5xl px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}
