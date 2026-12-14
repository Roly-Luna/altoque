import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { Badge } from "@/components/ui/badge";
import { PageHeader, Panel, Section, Stat } from "@/components/ui/feedback";
import { requireUser } from "@/lib/auth";
import { getPlatformOverview } from "@backend/modules/admin/admin.service";
import { formatDate, formatDateTime } from "@shared/format";
import { eventStatusLabel, type EventStatusValue } from "@shared/labels";

export const metadata: Metadata = { title: "Administración" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await requireUser("/admin");
  if (!user.roles.includes("ADMIN")) notFound();
  const o = await getPlatformOverview(user);
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main id="contenido" className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <PageHeader title="Administración de la plataforma" description="Vista agregada y de solo lectura." />
        <Panel className="grid grid-cols-2 gap-px overflow-hidden bg-border md:grid-cols-4 [&>*]:bg-background">
          <Stat label="Usuarios" value={o.users} />
          <Stat label="Organizadores" value={o.organizers.length} />
          <Stat label="Eventos publicados" value={(o.eventsByStatus.PUBLISHED ?? 0) + (o.eventsByStatus.IN_PROGRESS ?? 0)} hint={Object.entries(o.eventsByStatus).map(([k, v]) => `${eventStatusLabel[k as EventStatusValue]}: ${v}`).join(" · ")} />
          <Stat label="Solicitudes de plan" value={o.ordersPending} hint="Pendientes (sin cobro)" />
        </Panel>
        <Section title="Organizadores">
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[40rem] text-sm">
              <thead className="bg-muted text-left text-xs text-muted-foreground"><tr><th className="px-4 py-2 font-medium">Organización</th><th className="px-4 py-2 font-medium">Responsable</th><th className="px-4 py-2 font-medium">Plan</th><th className="px-4 py-2 text-right font-medium">Eventos</th><th className="px-4 py-2 font-medium">Alta</th></tr></thead>
              <tbody className="divide-y divide-border">
                {o.organizers.map((org) => (
                  <tr key={org.id}>
                    <td className="px-4 py-2 font-medium">{org.name}</td>
                    <td className="px-4 py-2">{org.owner.fullName}</td>
                    <td className="px-4 py-2">{org.subscriptions[0] ? <Badge tone="info">{org.subscriptions[0].plan.name}</Badge> : "—"}</td>
                    <td className="tabular px-4 py-2 text-right">{org._count.events}</td>
                    <td className="px-4 py-2">{formatDate(org.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
        <Section title="Actividad reciente (auditoría)">
          <ul className="divide-y divide-border rounded-lg border border-border text-sm">
            {o.recentAudit.map((a) => (
              <li key={a.id} className="flex flex-wrap gap-3 px-4 py-2">
                <span className="tabular w-32 text-muted-foreground">{formatDateTime(a.createdAt)}</span>
                <code className="text-xs">{a.action}</code>
                <span className="text-muted-foreground">{a.organizer?.name ?? "Plataforma"}</span>
              </li>
            ))}
          </ul>
        </Section>
      </main>
    </div>
  );
}
