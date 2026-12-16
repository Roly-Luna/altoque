import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requireOwner } from "@/server/session";
import { PanelShell } from "@/components/panel-shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Administración", robots: { index: false } };

export default async function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <PanelShell organizer={await requireOwner()} menu="admin">
      {children}
    </PanelShell>
  );
}
