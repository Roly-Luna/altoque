import type { Metadata } from "next";
import { Users } from "lucide-react";
import { WaitlistBadge } from "@/components/ui/badge";
import { EmptyState, Section } from "@/components/ui/feedback";
import { ParticipantsTable } from "@/components/dashboard/participants-table";
import { requireOrganizer } from "@/lib/auth";
import { loadOwnedEvent } from "../load";
import { listEventParticipants } from "@backend/modules/participants/participant.service";
import { formatDateTime } from "@shared/format";

export const metadata: Metadata = { title: "Participantes" };
export const dynamic = "force-dynamic";

export default async function ParticipantsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { org } = await requireOrganizer(`/dashboard/events/${id}/participants`);
  await loadOwnedEvent(org, id);
  const { event, participants, waitlist } = await listEventParticipants(org, id);
  const rows = participants.map((p) => ({
    id: p.id,
    status: p.status,
    reservedAt: p.reservedAt,
    expiresAt: p.expiresAt,
    name: p.user.fullName,
    email: p.user.email,
    phone: p.user.profile?.phone ?? null,
    position: p.user.profile?.position ?? null,
    paymentStatus: p.payments[0]?.status ?? null,
    team: p.teamPlayer?.team ?? null,
  }));
  return (
    <div className="space-y-8">
      <Section title="Participantes" description="Datos de contacto visibles solo para tu organización.">
        {rows.length > 0 ? (
          <ParticipantsTable rows={rows} editable={!["FINISHED", "CANCELED"].includes(event.status)} />
        ) : (
          <EmptyState icon={<Users />} title="Aún no hay inscritos" description={event.status === "DRAFT" ? "Publica el evento y comparte el enlace." : "Comparte el enlace del evento por WhatsApp."} />
        )}
      </Section>
      <Section title="Lista de espera" description="Cuando se libera un cupo, se ofrece automáticamente al primero de la lista por el tiempo de reserva del evento.">
        {waitlist.length > 0 ? (
          <ol className="divide-y divide-border rounded-lg border border-border text-sm">
            {waitlist.map((w, i) => (
              <li key={w.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="tabular w-6 text-muted-foreground">{i + 1}</span>
                <span className="flex-1">
                  <span className="font-medium">{w.user.fullName}</span>
                  <span className="block text-xs text-muted-foreground">{w.user.email} · en espera desde {formatDateTime(w.createdAt)}</span>
                </span>
                {i === 0 && w.status === "WAITING" && <span className="text-xs font-medium text-chart-1">Siguiente en recibir cupo</span>}
                {w.status === "OFFERED" && w.offerExpiresAt && <span className="text-xs text-muted-foreground">Oferta hasta {formatDateTime(w.offerExpiresAt)}</span>}
                <WaitlistBadge status={w.status} />
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">Nadie en lista de espera.</p>
        )}
      </Section>
    </div>
  );
}
