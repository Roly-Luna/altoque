import type { Metadata } from "next";
import Link from "next/link";
import { Alert, Panel, Section, Stat } from "@/components/ui/feedback";
import { CapacityBar } from "@/components/events/capacity-bar";
import { ShareButtons } from "@/components/events/share-buttons";
import { EventActions } from "@/components/dashboard/event-actions";
import { EventImageManager } from "@/components/dashboard/event-image";
import { requireOrganizer } from "@/lib/auth";
import { getEventOverview } from "@backend/modules/events/event.service";
import { loadOwnedEvent } from "./load";
import { formatLongDate, formatMoney, formatTimeRange } from "@shared/format";
import { formatLabel, modalityLabel, paymentStatusLabel, registrationStatusLabel, sportLabel, type PaymentStatusValue, type RegistrationStatusValue } from "@shared/labels";

export const metadata: Metadata = { title: "Evento" };
export const dynamic = "force-dynamic";

export default async function EventOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { org } = await requireOrganizer(`/dashboard/events/${id}`);
  await loadOwnedEvent(org, id);
  const o = await getEventOverview(org, id);
  const e = o.event;
  const activeRegs = (o.registrations.RESERVED ?? 0) + (o.registrations.PENDING_VALIDATION ?? 0) + (o.registrations.CONFIRMED ?? 0);
  const pendingCount = o.payments.PENDING?.count ?? 0;

  return (
    <div className="space-y-8">
      <EventActions eventId={e.id} status={e.status} hasRegistrations={activeRegs > 0} />

      {e.status === "DRAFT" && (
        <Alert tone="info" title="Este evento es un borrador">Solo tú lo ves. Revisa los datos y publícalo para recibir inscripciones.</Alert>
      )}
      {pendingCount > 0 && (
        <Alert tone="warning" title={`${pendingCount} comprobante(s) por revisar`} action={<Link href={`/dashboard/events/${e.id}/payments`} className="text-sm font-medium underline">Revisar</Link>}>
          Verifica en tu app de Yape o Plin que recibiste el dinero antes de aprobar.
        </Alert>
      )}

      <Panel className="grid grid-cols-2 gap-px overflow-hidden bg-border md:grid-cols-4 [&>*]:bg-background">
        <Stat label="Cupos ocupados" value={`${o.occupied}/${e.maxParticipants}`} hint={`${o.available} disponibles`} />
        <Stat label="Confirmados" value={o.registrations.CONFIRMED ?? 0} hint={`${o.registrations.PENDING_VALIDATION ?? 0} con pago en revisión`} />
        <Stat label="Ingresos registrados" value={formatMoney(o.payments.APPROVED?.amountCents ?? 0)} hint={`${o.payments.APPROVED?.count ?? 0} pagos aprobados`} />
        <Stat label="Lista de espera" value={o.waitlist} hint={`${o.teams} equipos · ${o.matches} partidos`} />
      </Panel>

      <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
        <Section title="Detalles">
          <dl className="divide-y divide-border rounded-lg border border-border text-sm">
            {[
              ["Fecha", formatLongDate(e.startsAt)],
              ["Horario", formatTimeRange(e.startsAt, e.endsAt)],
              ["Sede", `${e.venue} — ${e.address}${e.district ? `, ${e.district}` : ""}`],
              ["Deporte y modalidad", `${sportLabel[e.sport]} · ${modalityLabel[e.modality]} · ${formatLabel[e.format]}`],
              ["Precio", e.priceCents === 0 ? "Gratis" : formatMoney(e.priceCents)],
              ["Equipos", `${e.teamCount} equipos de ${e.teamCapacity} jugadores`],
              ["Tiempo para pagar", `${e.reservationMinutes} minutos`],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[9rem_1fr] gap-3 px-4 py-2.5">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="first-letter:uppercase">{v}</dd>
              </div>
            ))}
          </dl>
          {e.description && <p className="whitespace-pre-line text-sm text-muted-foreground">{e.description}</p>}
        </Section>

        <div className="space-y-8">
          <Section title="Ocupación">
            <CapacityBar taken={o.occupied} max={e.maxParticipants} />
            <ul className="space-y-1 text-sm">
              {(["CONFIRMED", "PENDING_VALIDATION", "RESERVED", "CANCELED", "EXPIRED"] as RegistrationStatusValue[]).map((s) => (
                <li key={s} className="flex justify-between"><span className="text-muted-foreground">{registrationStatusLabel[s]}</span><span className="tabular">{o.registrations[s] ?? 0}</span></li>
              ))}
            </ul>
          </Section>
          <Section title="Pagos">
            <ul className="space-y-1 text-sm">
              {(["PENDING", "APPROVED", "REJECTED", "REFUNDED"] as PaymentStatusValue[]).map((s) => (
                <li key={s} className="flex justify-between">
                  <span className="text-muted-foreground">{paymentStatusLabel[s]}</span>
                  <span className="tabular">{o.payments[s]?.count ?? 0} · {formatMoney(o.payments[s]?.amountCents ?? 0)}</span>
                </li>
              ))}
            </ul>
          </Section>
          {e.status !== "DRAFT" && (
            <Section title="Convocatoria">
              <ShareButtons slug={e.slug} name={e.name} startsAt={e.startsAt} endsAt={e.endsAt} venue={e.venue} district={e.district} priceCents={e.priceCents} available={o.available} compact />
            </Section>
          )}
          <Section title="Imagen">
            <EventImageManager eventId={e.id} hasImage={!!e.imageKey} editable={!["FINISHED", "CANCELED"].includes(e.status)} />
          </Section>
        </div>
      </div>
    </div>
  );
}
