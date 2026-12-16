import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { getOwnedEventWithStats } from "@/server/events";
import { isAppError } from "@/server/errors";
import { EventForm } from "@/components/event-form";
import { centsToInput, toLimaParts } from "@/lib/format";

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const organizer = await requireOrganizer();
  const { id } = await params;
  const event = await getOwnedEventWithStats(organizer.id, id).catch((e) => (isAppError(e) ? null : Promise.reject(e)));
  if (!event) notFound();
  const start = toLimaParts(event.starts_at);

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <Link href={`/panel/eventos/${event.id}`} className="inline-flex items-center gap-1 text-sm text-muted-fg hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Volver
      </Link>
      <h1 className="text-xl font-bold">Editar evento</h1>
      <EventForm
        eventId={event.id}
        photoUrl={event.photo_v ? `/api/foto/${event.id}?v=${event.photo_v}` : undefined}
        priceLocked={event.taken > 0}
        initial={{
          name: event.name,
          venue: event.venue,
          address: event.address ?? "",
          district: event.district ?? "",
          date: start.date,
          startTime: start.time,
          endTime: toLimaParts(event.ends_at).time,
          price: centsToInput(event.price_cents),
          capacity: String(event.capacity),
          mapsUrl: event.maps_url ?? "",
          fieldLabel: event.field_label ?? "",
          courtLabel: event.court_label ?? "",
          modality: event.modality ?? "",
          notes: event.notes ?? "",
        }}
      />
    </div>
  );
}
