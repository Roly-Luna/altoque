import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Ticket } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { PaymentBadge, RegistrationBadge, WaitlistBadge } from "@/components/ui/badge";
import { EmptyState, PageHeader, Section } from "@/components/ui/feedback";
import { DateBlock } from "@/components/events/date-block";
import { requireUser } from "@/lib/auth";
import { listMyRegistrations, listMyWaitlist } from "@backend/modules/participants/registration.service";
import { formatDateTime, formatMoney, formatTimeRange } from "@shared/format";

export const metadata: Metadata = { title: "Mis inscripciones" };
export const dynamic = "force-dynamic";

export default async function MyRegistrationsPage() {
  const user = await requireUser("/profile/registrations");
  const [registrations, waitlist] = await Promise.all([listMyRegistrations(user.id), listMyWaitlist(user.id)]);
  const now = new Date();
  const upcoming = registrations.filter((r) => r.event.endsAt >= now && !["CANCELED", "EXPIRED"].includes(r.status));
  const past = registrations.filter((r) => !upcoming.includes(r));

  const effectiveStatus = (r: (typeof registrations)[number]) =>
    r.status === "RESERVED" && r.expiresAt && r.expiresAt <= now ? "EXPIRED" : r.status;

  const Row = ({ r }: { r: (typeof registrations)[number] }) => (
    <li>
      <Link href={`/profile/registrations/${r.id}`} className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-muted">
        <DateBlock date={r.event.startsAt} />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate font-medium">{r.event.name}</p>
          <p className="truncate text-sm text-muted-foreground">
            <span className="tabular">{formatTimeRange(r.event.startsAt, r.event.endsAt)}</span> · {r.event.venue} · {r.event.organizer.name}
          </p>
          <div className="flex flex-wrap gap-2">
            <RegistrationBadge status={effectiveStatus(r)} />
            {r.payments[0] && <PaymentBadge status={r.payments[0].status} />}
            {r.event.status === "CANCELED" && <span className="text-xs text-danger">Evento cancelado</span>}
          </div>
        </div>
        <span className="tabular hidden text-sm font-medium sm:block">{r.event.priceCents === 0 ? "Gratis" : formatMoney(r.event.priceCents)}</span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );

  return (
    <div className="space-y-8">
      <PageHeader title="Mis inscripciones" description="Tus cupos, pagos y listas de espera." actions={<ButtonLink href="/events" variant="outline" size="sm">Buscar eventos</ButtonLink>} />

      {waitlist.length > 0 && (
        <Section title="Listas de espera">
          <ul className="divide-y divide-border rounded-lg border border-border">
            {waitlist.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/events/${w.event.slug}`} className="font-medium hover:underline">{w.event.name}</Link>
                  {w.status === "OFFERED" && w.offerExpiresAt && (
                    <p className="text-sm text-success">Se liberó un cupo para ti: tómalo antes del {formatDateTime(w.offerExpiresAt)}.</p>
                  )}
                </div>
                <WaitlistBadge status={w.status} />
                {w.status === "OFFERED" && <ButtonLink href={`/events/${w.event.slug}`} size="sm">Tomar cupo</ButtonLink>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Próximos">
        {upcoming.length > 0 ? (
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">{upcoming.map((r) => <Row key={r.id} r={r} />)}</ul>
        ) : (
          <EmptyState icon={<Ticket />} title="No tienes inscripciones próximas" description="Explora las pichangas abiertas y reserva tu cupo." action={<ButtonLink href="/events" size="sm">Explorar eventos</ButtonLink>} />
        )}
      </Section>

      {past.length > 0 && (
        <Section title="Historial">
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">{past.map((r) => <Row key={r.id} r={r} />)}</ul>
        </Section>
      )}
    </div>
  );
}
