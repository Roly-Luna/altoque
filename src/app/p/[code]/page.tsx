import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock3, XCircle } from "lucide-react";
import { getPaymentByCode } from "@/server/registrations";
import { SiteHeader } from "@/components/site-shell";
import { CopyLinkButton } from "@/components/copy-link-button";
import { AutoRefresh } from "@/components/auto-refresh";
import { formatCourt, formatDay, formatMoney, formatTimeRange } from "@/lib/format";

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
    APPROVED: { icon: CheckCircle2, tone: "text-ok bg-ok-soft", title: "¡Pago confirmado!", text: "Tu cupo está asegurado. Nos vemos en la cancha." },
    REJECTED: { icon: XCircle, tone: "text-bad bg-bad-soft", title: "Pago rechazado", text: payment.reject_reason ? `Motivo: ${payment.reject_reason}` : "Comunícate con quien organiza." },
  }[payment.status];
  const players = [payment.payer_name, ...payment.guest_names];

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
            <dd>{players.join(", ")}</dd>
          </div>
          <div>
            <dt>Documento</dt>
            <dd>
              {payment.doc_type} ···{payment.doc_last}
            </dd>
          </div>
          <div>
            <dt>Pagado con</dt>
            <dd>
              {payment.method === "YAPE" ? "Yape" : "Plin"} · Op. {payment.operation_number}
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

        <div className="mt-6 flex justify-center">
          <CopyLinkButton label="Copiar link de este pago" />
        </div>
      </main>
    </>
  );
}
