import Link from "next/link";
import { requireOrganizer } from "@/server/session";
import { getOwnedEvent, listEventTeams } from "@/server/events";
import { isAppError } from "@/server/errors";
import { EventForm, type EventFormValues } from "@/components/event-form";
import { Alert, PageHeader } from "@/components/ui";
import { centsToInput, nextWeeklyDate, toLimaParts } from "@/lib/format";

export default async function NewEventPage({ searchParams }: { searchParams: Promise<{ desde?: string }> }) {
  const organizer = await requireOrganizer();
  const { desde } = await searchParams;

  let initial: EventFormValues = {
    name: "", venue: "", address: "", district: "", mapsUrl: "", fieldLabel: "", courtLabel: "", modality: "",
    date: "", startTime: "20:00", endTime: "21:00", price: "", capacity: "14", notes: "", hasDrone: false, hasPhotos: false,
    teams: [
      { name: "", fullPaid: false },
      { name: "", fullPaid: false },
    ],
  };
  let photoUrl: string | undefined;
  let reused: string | null = null;
  if (desde) {
    // «Reutilizar»: copia todo y propone la misma hora la próxima semana.
    const source = await getOwnedEvent(organizer.id, desde).catch((e) => (isAppError(e) ? null : Promise.reject(e)));
    if (source) {
      reused = source.name;
      if (source.photo_v) photoUrl = `/api/foto/${source.id}?v=${source.photo_v}`;
      initial = {
        name: source.name,
        venue: source.venue,
        address: source.address ?? "",
        district: source.district ?? "",
        date: nextWeeklyDate(source.starts_at),
        startTime: toLimaParts(source.starts_at).time,
        endTime: toLimaParts(source.ends_at).time,
        price: centsToInput(source.price_cents),
        capacity: String(source.capacity),
        mapsUrl: source.maps_url ?? "",
        fieldLabel: source.field_label ?? "",
        courtLabel: source.court_label ?? "",
        modality: source.modality ?? "",
        notes: source.notes ?? "",
        hasDrone: source.has_drone,
        hasPhotos: source.has_photos,
        // Se copian los nombres; «ya pagó completo» se vuelve a marcar en cada partido.
        teams: (await listEventTeams(source.id)).map((t) => ({ name: t.name ?? "", fullPaid: false })),
      };
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader back={{ href: "/panel", label: "Eventos" }} title={reused ? "Reutilizar evento" : "Nuevo evento"} />
      {reused && <Alert>Copiamos «{reused}» para la próxima semana. Revisa la fecha y listo.</Alert>}
      {!organizer.yape_phone && !organizer.plin_phone && (
        <Alert tone="warn">
          Antes de crear eventos registra tu Yape o Plin en{" "}
          <Link href="/panel/cobros" className="font-semibold underline">
            Cobros
          </Link>
          .
        </Alert>
      )}
      <EventForm initial={initial} photoUrl={photoUrl} copyPhotoFrom={photoUrl && desde} />
    </div>
  );
}
