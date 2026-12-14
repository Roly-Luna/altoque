import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/feedback";
import { EventForm } from "@/components/forms/event-form";
import { requireOrganizer } from "@/lib/auth";
import { loadOwnedEvent } from "../load";
import { centsToInput, toLimaParts } from "@shared/format";
import { prisma } from "@backend/services/prisma";

export const metadata: Metadata = { title: "Editar evento" };
export const dynamic = "force-dynamic";

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { org } = await requireOrganizer(`/dashboard/events/${id}/edit`);
  const event = await loadOwnedEvent(org, id);
  if (["FINISHED", "CANCELED"].includes(event.status)) redirect(`/dashboard/events/${id}`);
  const start = toLimaParts(event.startsAt);
  const end = toLimaParts(event.endsAt);
  const registrations = await prisma.eventParticipant.count({ where: { eventId: id, status: { in: ["RESERVED", "PENDING_VALIDATION", "CONFIRMED"] } } });
  return (
    <div className="max-w-3xl space-y-8">
      <PageHeader title="Editar evento" />
      <EventForm
        mode="edit"
        eventId={event.id}
        hasRegistrations={registrations > 0}
        defaults={{
          name: event.name,
          description: event.description,
          sport: event.sport,
          modality: event.modality,
          format: event.format,
          date: start.date,
          startTime: start.time,
          endTime: end.time,
          venue: event.venue,
          address: event.address,
          district: event.district ?? "",
          price: centsToInput(event.priceCents),
          maxParticipants: event.maxParticipants,
          teamCount: event.teamCount,
          teamCapacity: event.teamCapacity,
          reservationMinutes: event.reservationMinutes,
        }}
      />
    </div>
  );
}
