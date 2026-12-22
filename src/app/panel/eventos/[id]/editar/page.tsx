import { notFound } from "next/navigation";
import { requireOrganizer } from "@/server/session";
import { getOwnedEventWithStats, listEventTeams } from "@/server/events";
import { isAppError } from "@/server/errors";
import { EventForm } from "@/components/event-form";
import { savedLogo } from "@/lib/team-draft";
import { PageHeader } from "@/components/ui";
import { centsToInput, toLimaParts } from "@/lib/format";

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const organizer = await requireOrganizer();
  const { id } = await params;
  const event = await getOwnedEventWithStats(organizer.id, id).catch((e) => (isAppError(e) ? null : Promise.reject(e)));
  if (!event) notFound();
  const start = toLimaParts(event.starts_at);
  const teams = await listEventTeams(event.id);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader back={{ href: `/panel/eventos/${event.id}`, label: "Volver" }} title="Editar versus" />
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
          hasDrone: event.has_drone,
          hasPhotos: event.has_photos,
          extras: event.extras,
          showScore: event.show_score,
          showLineup: event.show_lineup,
          teams: teams.map((t) => ({ name: t.name ?? "", logo: null, saved: savedLogo(t), fullPaid: t.full_paid })),
        }}
      />
    </div>
  );
}
