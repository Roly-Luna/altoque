import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireOrganizer } from "@/server/session";
import { getOwnedEvent } from "@/server/events";
import { isAppError } from "@/server/errors";
import { EventForm, type EventFormValues } from "@/components/event-form";
import { Alert } from "@/components/ui";
import { centsToInput, nextWeeklyDate, toLimaParts } from "@/lib/format";

export default async function NewEventPage({ searchParams }: { searchParams: Promise<{ desde?: string }> }) {
  const organizer = await requireOrganizer();
  const { desde } = await searchParams;

  let initial: EventFormValues = {
    name: "Pichanga de fútbol 7", venue: "", address: "", district: "", mapsUrl: "", fieldLabel: "", courtLabel: "", modality: "F7",
    date: "", startTime: "20:00", endTime: "21:00", price: "", capacity: "14", notes: "",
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
      };
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <Link href="/panel" className="inline-flex items-center gap-1 text-sm text-muted-fg hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Eventos
      </Link>
      <h1 className="text-xl font-bold">{reused ? "Reutilizar evento" : "Nuevo evento"}</h1>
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
