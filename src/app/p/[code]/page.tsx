import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentOrganizer } from "@/server/session";
import { CheckCircle2, Clock3, XCircle } from "lucide-react";
import { getPaymentByCode } from "@/server/registrations";
import { SiteHeader } from "@/components/site-shell";
import { CopyLinkButton } from "@/components/copy-link-button";
import { formatCourt, formatDay, formatMoney, formatTimeRange } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Estado de tu pago", robots: { index: false } };

export default async function PaymentStatusPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const player = await currentOrganizer();
  const payment = await getPaymentByCode(code, player?.id);
  if (!payment && !player) redirect(`/ingresar?next=/p/${encodeURIComponent(code)}`);
  if (!payment) notFound();

  const view = {
    PENDING: { icon: Clock3, tone: "text-warn bg-warn-soft", title: "Pago enviado", text: "Quien organiza revisará tu pago en su app y lo confirmará. Guarda este link para ver el estado." },
    APPROVED: { icon: CheckCircle2, tone: "text-ok bg-ok-soft", title: "¡Pago confirmado!", text: "Tu cupo está asegurado. Nos vemos en la cancha." },
    REJECTED: { icon: XCircle, tone: "text-bad bg-bad-soft", title: "Pago rechazado", text: payment.reject_reason ? `Motivo: ${payment.reject_reason}` : "Comunícate con quien organiza." },
  }[payment.status];
  const players = [payment.payer_name, ...payment.guest_names];

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-lg px-4 py-10">
        <div className={`flex items-center gap-3 rounded-xl p-4 ${view.tone}`}>
          <view.icon className="size-7 shrink-0" aria-hidden />
          <div>
            <h1 className="text-lg font-bold">{view.title}</h1>
            <p className="text-sm">{view.text}</p>
          </div>
        </div>

        <dl className="mt-6 divide-y rounded-xl border text-sm [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:p-3 [&_dt]:text-muted-fg [&_dd]:text-right [&_dd]:font-medium">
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
            <dd className="text-base tabular">{formatMoney(payment.amount_cents)}</dd>
          </div>
          <div>
            <dt>Código</dt>
            <dd className="font-mono">{payment.code}</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap justify-center gap-4">
          {payment.status === "PENDING" && <a href={`/p/${payment.code}`} className="font-semibold underline">Actualizar estado</a>}
          <CopyLinkButton label="Copiar enlace" />
        </div>
      </main>
    </>
  );
}
