import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { requireOrganizer } from "@/server/session";
import { trialStatus } from "@/server/organizers";
import { Logo } from "@/components/logo";
import { LogoutButton } from "@/components/logout-button";
import { PanelNav } from "@/components/panel-nav";
import { ThemeToggle } from "@/components/theme-toggle";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Panel", robots: { index: false } };

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const organizer = await requireOrganizer();
  const trial = trialStatus(organizer.trial_ends_at);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-3 px-4">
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
      <div className={trial.expired ? "bg-bad-soft text-bad" : "bg-lime/25"}>
        <p className="mx-auto max-w-3xl px-4 py-1.5 text-center text-xs font-medium">
          {trial.expired
            ? "Tu prueba gratuita terminó."
            : `Prueba gratis: te ${trial.daysLeft === 1 ? "queda 1 día" : `quedan ${trial.daysLeft} días`}.`}{" "}
          {!organizer.yape_phone && !organizer.plin_phone && (
            <Link href="/panel/cobros" className="underline">
              Registra tu Yape o Plin para empezar.
            </Link>
          )}
        </p>
      </div>
      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  );
}
