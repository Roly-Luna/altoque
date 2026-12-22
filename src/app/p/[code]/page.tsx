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

/** Enviado → Revisando → Confirmado: para que se vea en qué va el pago. */
function Tracker({ approved }: { approved: boolean }) {
  const steps = ["Captura enviada", "Revisando", "Confirmado"];
  const reached = approved ? 3 : 2;
  return (
    <ol className="mx-auto mt-6 flex max-w-sm items-start text-xs font-bold">
      {steps.map((s, i) => {
        const done = i < reached;
        const now = !approved && i === 1;
        return (
          <li key={s} className="relative flex flex-1 flex-col items-center gap-1.5">
            {i > 0 && <span className={`absolute top-3.5 right-1/2 h-1 w-full origin-left animate-grow-x rounded-full ${done ? "bg-current" : "bg-current/20"}`} style={{ animationDelay: `${i * 250}ms` }} aria-hidden />}
            <span className={`relative flex size-8 animate-pop items-center justify-center rounded-full border-2 border-current ${done ? "bg-current" : "bg-card"} ${now ? "attention" : ""}`} style={{ animationDelay: `${i * 250}ms` }}>
              {done && !now ? <CheckCircle2 className="size-5 text-bg" aria-hidden /> : now ? <Clock3 className="size-4 animate-spin text-bg [animation-duration:3s]" aria-hidden /> : null}
            </span>
            <span className={done ? "" : "opacity-60"}>{s}</span>
          </li>
        );
      })}
    </ol>
  );
}

// Estado del pago para el participante (sin cuenta): se accede con el código único del link.
export default async function PaymentStatusPage({ params }: { params: Promise<{ code: string }> }) {
  const payment = await getPaymentByCode((await params).code);
  if (!payment || payment.status === "UNPAID") notFound();

  const view = {
    PENDING: {
      icon: Clock3,
      tone: "text-warn bg-warn-soft",
      title: "¡Tu captura llegó!",
      text: (
        <>
          <strong>Tu cupo ya está separado.</strong> Quien organiza revisa tu pago y te confirma. <strong>No pagues de nuevo.</strong>
        </>
      ),
    },
    APPROVED: {
      icon: CheckCircle2,
      tone: "text-ok bg-ok-soft",
      title: "¡Pago confirmado!",
      text: (
        <>
          <strong>Ya estás en la lista.</strong> Abajo ves quiénes van. ¡Nos vemos en la cancha!
        </>
      ),
    },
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
          {payment.status !== "REJECTED" && <Tracker approved={payment.status === "APPROVED"} />}
        </div>
        {payment.status === "PENDING" && <p className="mt-3 text-center text-sm text-muted-fg">Esta página se actualiza sola. Guarda el link para volver cuando quieras.</p>}

        <dl className="surface mt-5 divide-y text-[15px] [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:px-5 [&>div]:py-3.5 [&_dt]:text-muted-fg [&_dd]:text-right [&_dd]:font-semibold">
          <div>
            <dt>Versus</dt>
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
            <a data-track="abrir_maps" href={mapsLink(event)} target="_blank" rel="noreferrer" className={buttonClasses("outline")}>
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
            <PlayersList entries={rosterEntries(roster)} teams={teams} capacity={event.capacity} reserved={event.reserved_spots} showLineup={event.show_lineup} highlight={players} />
          </div>
        )}
      </main>
    </>
  );
}
