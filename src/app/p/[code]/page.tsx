import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock3, Navigation, XCircle } from "lucide-react";
import { eventRoster, getPaymentByCode } from "@/server/registrations";
import { getPublicEvent, listEventTeams } from "@/server/events";
import { PlayersList } from "@/components/players-list";
import { buttonClasses } from "@/components/ui";
import { rosterEntries } from "@/lib/share-text";
import { METHOD_LABELS } from "@/lib/validators";
import { SiteHeader } from "@/components/site-shell";
import { CopyLinkButton } from "@/components/copy-link-button";
import { AutoRefresh } from "@/components/auto-refresh";
import { formatCourt, formatDay, formatMoney, formatTimeRange, mapsLink } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Estado de tu pago", robots: { index: false } };

const CONFETTI = ["#c8f536", "#2ee283", "#ffcf4a", "#6fd0ff", "#c5b0ff"];
function Confetti() {
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 22 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: CONFETTI[i % CONFETTI.length], animationDelay: `${(i % 7) * 0.12}s` }} />
      ))}
    </div>
  );
}

// Estado del pago para el participante (sin cuenta): se accede con el código único del link.
export default async function PaymentStatusPage({ params }: { params: Promise<{ code: string }> }) {
  const payment = await getPaymentByCode((await params).code);
  if (!payment) notFound();

  const view = {
    PENDING: { icon: Clock3, tone: "text-warn bg-warn-soft", title: "Pago enviado", text: "Quien organiza revisará tu pago y lo confirmará. Deja esta página abierta o guarda el link: se actualiza sola cuando te aprueben." },
    APPROVED: { icon: CheckCircle2, tone: "text-ok bg-ok-soft", title: "¡Pago confirmado!", text: "Ya estás en la lista. Abajo puedes ver quiénes van. ¡Nos vemos en la cancha!" },
    REJECTED: { icon: XCircle, tone: "text-bad bg-bad-soft", title: "Pago rechazado", text: payment.reject_reason ? `Motivo: ${payment.reject_reason}` : "Comunícate con quien organiza." },
  }[payment.status];
  const players = [payment.payer_name, ...payment.guest_names];
  // La lista de quiénes van se muestra a quien tiene el link de su pago (no rechazado).
  const showRoster = payment.status !== "REJECTED";
  const [event, roster, teams] = showRoster
    ? await Promise.all([getPublicEvent(payment.event_slug), eventRoster(payment.event_id), listEventTeams(payment.event_id)])
    : [null, [], []];

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-xl px-4 py-10">
        {payment.status === "PENDING" && <AutoRefresh seconds={20} />}
        <div className={`relative overflow-hidden rounded-3xl p-8 text-center ${view.tone}`}>
          {payment.status === "APPROVED" && <Confetti />}
          <view.icon className="mx-auto size-16 animate-pop" aria-hidden />
          <h1 className="mt-3 text-3xl font-extrabold">{view.title}</h1>
          <p className="mx-auto mt-1 max-w-sm font-medium">{view.text}</p>
        </div>

        <dl className="surface mt-5 divide-y text-[15px] [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:px-5 [&>div]:py-3.5 [&_dt]:text-muted-fg [&_dd]:text-right [&_dd]:font-semibold">
          <div>
            <dt>Evento</dt>
            <dd>
              <Link href={`/e/${payment.event_slug}`} className="underline-offset-2 hover:underline">
                {payment.event_name}
              </Link>
            </dd>
          </div>
          <div>
            <dt>Cuándo</dt>
            <dd>
              {formatDay(payment.starts_at)}, {formatTimeRange(payment.starts_at, payment.ends_at)}
            </dd>
          </div>
          <div>
            <dt>Dónde</dt>
            <dd>{[payment.venue, formatCourt(payment.field_label, payment.court_label)].filter(Boolean).join(" · ")}</dd>
          </div>
          <div>
            <dt>Jugadores ({players.length})</dt>
            <dd>{players.map((n, i) => `${n}${payment.keepers.includes(i) ? " 🧤" : ""}`).join(", ")}</dd>
          </div>
          <div>
            <dt>Pagado con</dt>
            <dd>
              {METHOD_LABELS[payment.method] ?? payment.method}
              {payment.operation_number && ` · Op. ${payment.operation_number}`}
            </dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd className="font-display text-xl tabular">{formatMoney(payment.amount_cents)}</dd>
          </div>
          <div>
            <dt>Código</dt>
            <dd className="font-mono">{payment.code}</dd>
          </div>
        </dl>

        {event && (
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <a href={mapsLink(event)} target="_blank" rel="noreferrer" className={buttonClasses("outline")}>
              <Navigation className="size-4" aria-hidden /> Cómo llegar
            </a>
            <CopyLinkButton label="Copiar link de este pago" />
          </div>
        )}
        {!event && (
          <div className="mt-6 flex justify-center">
            <CopyLinkButton label="Copiar link de este pago" />
          </div>
        )}
        {event && (
          <div className="mt-6">
            <PlayersList entries={rosterEntries(roster)} teams={teams} capacity={event.capacity} reserved={event.reserved_spots} highlight={players} />
          </div>
        )}
      </main>
    </>
  );
}
