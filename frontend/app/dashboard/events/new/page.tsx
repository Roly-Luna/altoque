import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/feedback";
import { EventForm } from "@/components/forms/event-form";
import { requireOrganizer } from "@/lib/auth";
import { toLimaParts } from "@shared/format";

export const metadata: Metadata = { title: "Nuevo evento" };

/** Fecha sugerida: misma fecha de la próxima semana (hora de Lima). */
function suggestedDate() {
  return toLimaParts(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)).date;
}

export default async function NewEventPage() {
  await requireOrganizer("/dashboard/events/new");
  const nextWeek = suggestedDate();
  return (
    <div className="max-w-3xl space-y-8">
      <PageHeader title="Nuevo evento" description="Se guardará como borrador. Podrás revisarlo antes de publicarlo." />
      <EventForm
        mode="create"
        defaults={{
          name: "",
          description: "",
          sport: "FOOTBALL",
          modality: "F7",
          format: "PICHANGA",
          date: nextWeek,
          startTime: "20:00",
          endTime: "22:00",
          venue: "",
          address: "",
          district: "",
          price: "15.00",
          maxParticipants: 14,
          teamCount: 2,
          teamCapacity: 7,
          reservationMinutes: 60,
        }}
      />
    </div>
  );
}
