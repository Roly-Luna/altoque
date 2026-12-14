import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, CalendarX } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EventStatusBadge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/feedback";
import { requireOrganizer } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { listOrganizerEvents } from "@backend/modules/events/event.service";
import { formatDate, formatMoney, formatTimeRange } from "@shared/format";

export const metadata: Metadata = { title: "Mis eventos" };
export const dynamic = "force-dynamic";

const FILTERS = [
  { value: "", label: "Todos" },
  { value: "DRAFT", label: "Borradores" },
  { value: "PUBLISHED", label: "Publicados" },
  { value: "IN_PROGRESS", label: "En curso" },
  { value: "FINISHED", label: "Finalizados" },
  { value: "CANCELED", label: "Cancelados" },
];

export default async function OrganizerEventsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const { org } = await requireOrganizer("/dashboard/events");
  const { status = "", q = "" } = await searchParams;
  const events = await listOrganizerEvents(org, { status, q });
  return (
    <div className="space-y-6">
      <PageHeader title="Eventos" description="Crea, publica y administra tus pichangas y torneos." actions={<ButtonLink href="/dashboard/events/new" icon={<CalendarPlus className="size-4" />}>Nuevo evento</ButtonLink>} />
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <nav aria-label="Filtrar por estado" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <ul className="flex min-w-max gap-1">
            {FILTERS.map((f) => (
              <li key={f.value}>
                <Link
                  href={f.value ? `/dashboard/events?status=${f.value}` : "/dashboard/events"}
                  aria-current={status === f.value ? "page" : undefined}
                  className={cn("rounded-md px-3 py-1.5 text-sm", status === f.value ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
                >
                  {f.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <form className="w-full md:w-64" role="search">
          {status && <input type="hidden" name="status" value={status} />}
          <input name="q" defaultValue={q} placeholder="Buscar por nombre" aria-label="Buscar eventos" className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/25" />
        </form>
      </div>

      {events.length === 0 ? (
        <EmptyState icon={<CalendarX />} title={status || q ? "No hay eventos con ese filtro" : "Todavía no creaste eventos"} action={<ButtonLink href="/dashboard/events/new" size="sm">Crear evento</ButtonLink>} />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[44rem] text-sm">
            <thead className="bg-muted text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Evento</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Fecha</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Estado</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Cupos</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Precio</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Pagos por revisar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {events.map((e) => (
                <tr key={e.id} className="transition-colors hover:bg-muted">
                  <td className="px-4 py-3">
                    <Link href={`/dashboard/events/${e.id}`} className="font-medium hover:underline">{e.name}</Link>
                    <p className="text-xs text-muted-foreground">{e.venue}{e.district ? ` · ${e.district}` : ""}</p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {formatDate(e.startsAt)}
                    <p className="tabular text-xs text-muted-foreground">{formatTimeRange(e.startsAt, e.endsAt)}</p>
                  </td>
                  <td className="px-4 py-3"><EventStatusBadge status={e.status} /></td>
                  <td className="tabular px-4 py-3 text-right">{e.occupied}/{e.maxParticipants}</td>
                  <td className="tabular px-4 py-3 text-right">{e.priceCents === 0 ? "Gratis" : formatMoney(e.priceCents)}</td>
                  <td className="tabular px-4 py-3 text-right">
                    {e.pendingPayments > 0 ? (
                      <Link href={`/dashboard/events/${e.id}/payments`} className="font-medium text-warning hover:underline">{e.pendingPayments}</Link>
                    ) : (
                      <span className="text-muted-foreground">0</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
