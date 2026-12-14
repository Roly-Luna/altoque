import { Suspense } from "react";
import type { Metadata } from "next";
import { CalendarSearch } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui/feedback";
import { EventRow } from "@/components/events/event-row";
import { EventFilters } from "@/components/events/event-filters";
import { listPublicEvents } from "@backend/modules/events/public.service";

export const metadata: Metadata = { title: "Explorar eventos" };
export const dynamic = "force-dynamic";

export default async function EventsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const flat = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const events = await listPublicEvents(flat, 60);
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <PageHeader title="Explorar eventos" description="Pichangas y torneos abiertos para inscribirte." />
      <Suspense>
        <EventFilters />
      </Suspense>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {events.length === 1 ? "1 evento encontrado" : `${events.length} eventos encontrados`}
      </p>
      {events.length > 0 ? (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
          {events.map((event) => (
            <EventRow key={event.id} event={event} />
          ))}
        </ul>
      ) : (
        <EmptyState icon={<CalendarSearch />} title="No encontramos eventos con esos filtros" description="Prueba con otra fecha o distrito." />
      )}
    </div>
  );
}
