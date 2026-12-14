import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { EventStatusBadge } from "@/components/ui/badge";
import { TabNav } from "@/components/ui/tab-nav";
import { requireOrganizer } from "@/lib/auth";
import { loadOwnedEvent } from "./load";
import { prisma } from "@backend/services/prisma";
import { formatDate, formatTimeRange } from "@shared/format";

export default async function EventAdminLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { org } = await requireOrganizer(`/dashboard/events/${id}`);
  const event = await loadOwnedEvent(org, id);
  const pending = await prisma.participantPayment.count({ where: { eventId: id, status: "PENDING" } });
  const base = `/dashboard/events/${id}`;
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link href="/dashboard/events" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Eventos
        </Link>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">{event.name}</h1>
              <EventStatusBadge status={event.status} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {formatDate(event.startsAt)} · <span className="tabular">{formatTimeRange(event.startsAt, event.endsAt)}</span> · {event.venue}
            </p>
          </div>
          {event.status !== "DRAFT" && (
            <Link href={`/events/${event.slug}`} target="_blank" className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-chart-1 hover:underline">
              Página pública <ExternalLink className="size-3.5" aria-hidden />
            </Link>
          )}
        </div>
      </div>
      <TabNav
        items={[
          { href: base, label: "Resumen", exact: true },
          { href: `${base}/participants`, label: "Participantes" },
          { href: `${base}/payments`, label: "Pagos", count: pending },
          { href: `${base}/teams`, label: "Equipos" },
          { href: `${base}/matches`, label: "Partidos" },
          { href: `${base}/reports`, label: "Reportes" },
        ]}
      />
      {children}
    </div>
  );
}
