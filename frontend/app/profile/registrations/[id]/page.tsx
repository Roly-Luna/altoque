import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, FileText, MapPin } from "lucide-react";
import { PaymentBadge, RegistrationBadge } from "@/components/ui/badge";
import { Alert, Section } from "@/components/ui/feedback";
import { TeamSwatch } from "@/components/events/event-results";
import { PaymentSubmission } from "@/components/profile/payment-submission";
import { CancelRegistrationButton } from "@/components/profile/cancel-registration";
import { requireUser } from "@/lib/auth";
import { getMyRegistration } from "@backend/modules/participants/registration.service";
import { isAppError } from "@backend/utils/errors";
import { env } from "@backend/config/env";
import { formatDateTime, formatLongDate, formatMoney, formatTime, formatTimeRange } from "@shared/format";
import { paymentMethodLabel } from "@shared/labels";

export const metadata: Metadata = { title: "Mi inscripción" };
export const dynamic = "force-dynamic";

export default async function RegistrationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nuevo?: string }> }) {
  const { id } = await params;
  const { nuevo } = await searchParams;
  const user = await requireUser(`/profile/registrations/${id}`);
  let reg;
  try {
    reg = await getMyRegistration(user.id, id);
  } catch (error) {
    if (isAppError(error) && error.code === "NOT_FOUND") notFound();
    throw error;
  }
  const now = new Date();
  const event = reg.event;
  const expired = reg.status === "RESERVED" && reg.expiresAt !== null && reg.expiresAt <= now;
  const status = expired ? "EXPIRED" : reg.status;
  const lastPayment = reg.payments[0];
  const canPay = status === "RESERVED" && event.priceCents > 0 && ["PUBLISHED", "IN_PROGRESS"].includes(event.status);
  const canCancel = ["RESERVED", "PENDING_VALIDATION", "CONFIRMED"].includes(status) && event.startsAt > now && !["FINISHED", "CANCELED"].includes(event.status);
  const methods = event.organizer.paymentMethods;

  return (
    <div className="space-y-8">
      <Link href="/profile/registrations" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Mis inscripciones
      </Link>

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <RegistrationBadge status={status} />
          {lastPayment && <PaymentBadge status={lastPayment.status} />}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{event.name}</h1>
        <p className="text-sm text-muted-foreground first-letter:uppercase">
          {formatLongDate(event.startsAt)} · <span className="tabular">{formatTimeRange(event.startsAt, event.endsAt)}</span>
        </p>
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          <MapPin className="size-4" aria-hidden /> {event.venue} — {event.address}
        </p>
        <p className="text-sm">
          <Link className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" href={`/events/${event.slug}`}>Ver página pública del evento</Link>
        </p>
      </header>

      {nuevo && status === "CONFIRMED" && <Alert tone="success" title="¡Listo! Tu cupo está confirmado." />}
      {nuevo && status === "RESERVED" && (
        <Alert tone="success" title="¡Cupo reservado!">Ahora paga al organizador y adjunta tu comprobante para confirmar.</Alert>
      )}
      {event.status === "CANCELED" && <Alert tone="danger" title="El organizador canceló este evento.">Coordina la devolución directamente con el organizador.</Alert>}
      {status === "EXPIRED" && <Alert tone="warning" title="Tu reserva venció y el cupo se liberó.">Si aún hay cupos, puedes volver a inscribirte desde la página del evento.</Alert>}
      {status === "PENDING_VALIDATION" && (
        <Alert tone="info" title="Comprobante en revisión">El organizador verificará en su app de Yape o Plin que recibió el pago. Te mostraremos aquí el resultado.</Alert>
      )}
      {status === "CONFIRMED" && !nuevo && <Alert tone="success" title="Tu inscripción está confirmada." />}
      {lastPayment?.status === "REJECTED" && status === "RESERVED" && (
        <Alert tone="danger" title="El organizador rechazó tu comprobante">
          {lastPayment.rejectionReason ?? "Revisa los datos y envía uno nuevo."}
        </Alert>
      )}

      {reg.teamPlayer && (
        <p className="flex items-center gap-2 text-sm">
          Juegas en <TeamSwatch color={reg.teamPlayer.team.color} /> <strong>{reg.teamPlayer.team.name}</strong>
        </p>
      )}

      {canPay && (
        <Section title={`Paga ${formatMoney(event.priceCents)} al organizador`} description="El pago va directo al organizador. Al Toque no recibe ni guarda ese dinero.">
          {reg.expiresAt && (
            <p className="flex items-center gap-2 text-sm">
              <Clock className="size-4 text-warning" aria-hidden />
              Tienes hasta las <strong className="tabular">{formatTime(reg.expiresAt)}</strong> ({formatDateTime(reg.expiresAt)}) para adjuntar tu comprobante.
            </p>
          )}
          {methods.length === 0 ? (
            <Alert tone="warning" title="El organizador aún no configuró sus métodos de pago.">Contáctalo directamente antes de pagar.</Alert>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {methods.map((m) => (
                <li key={m.id} className="flex gap-4 rounded-lg border border-border p-4">
                  {m.qrImageKey && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/media/qr/${m.id}`} alt={`Código QR de ${paymentMethodLabel[m.type]}`} className="size-24 rounded border border-border object-cover" />
                  )}
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold">{paymentMethodLabel[m.type]}</p>
                    <p className="tabular text-lg font-medium tracking-wide">{m.phoneNumber.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3")}</p>
                    <p className="text-muted-foreground">Titular: {m.holderName}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {methods.length > 0 && (
            <PaymentSubmission participantId={reg.id} methods={methods.map((m) => m.type)} maxMb={env().MAX_UPLOAD_MB} />
          )}
        </Section>
      )}

      {reg.payments.length > 0 && (
        <Section title="Historial de pagos">
          <ul className="divide-y divide-border rounded-lg border border-border">
            {reg.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    <span className="tabular">{formatMoney(p.amountCents)}</span> · {p.methodType ? paymentMethodLabel[p.methodType] : "—"}
                    {p.operationNumber && <span className="text-muted-foreground"> · Op. {p.operationNumber}</span>}
                  </p>
                  <p className="text-xs text-muted-foreground">Enviado {formatDateTime(p.submittedAt)}{p.reviewedAt ? ` · revisado ${formatDateTime(p.reviewedAt)}` : ""}</p>
                </div>
                <PaymentBadge status={p.status} />
                {p.receipts.map((r) =>
                  r.purgedAt ? (
                    <span key={r.id} className="text-xs text-muted-foreground">Comprobante eliminado (retención)</span>
                  ) : (
                    <a key={r.id} href={`/api/receipts/${r.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-medium underline-offset-4 hover:underline">
                      <FileText className="size-3.5" aria-hidden /> Ver comprobante
                    </a>
                  ),
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {canCancel && (
        <div className="border-t border-border pt-6">
          <CancelRegistrationButton participantId={reg.id} paid={status === "CONFIRMED" && event.priceCents > 0} />
        </div>
      )}
    </div>
  );
}
