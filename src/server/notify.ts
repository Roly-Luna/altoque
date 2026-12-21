import "server-only";
import { queryOne } from "./db";
import { env } from "./env";
import { sendMails, type Mail } from "./mail";
import { formatDay, formatMoney, formatTimeRange } from "@/lib/format";
import { PLAN_LABELS, type Plan } from "@/lib/validators";

// Avisos por correo. Se llaman desde las rutas después de guardar: si fallan, el pago ya quedó
// registrado. `origin` es la URL pública de la app para armar los enlaces.

interface PaymentInfo {
  id: string;
  code: string;
  payer_name: string;
  email: string | null;
  spots: number;
  amount_cents: number;
  method: string;
  operation_number: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reject_reason: string | null;
  event_id: string;
  event_name: string;
  venue: string;
  starts_at: Date;
  ends_at: Date;
  organizer_email: string;
  organizer_name: string;
}

const paymentInfo = (where: string, value: string) =>
  queryOne<PaymentInfo>(
    `SELECT r.id, r.code, r.payer_name, r.email, r.spots, r.amount_cents, r.method, r.operation_number, r.status, r.reject_reason,
            e.id AS event_id, e.name AS event_name, e.venue, e.starts_at, e.ends_at,
            o.email AS organizer_email, COALESCE(o.holder_name, o.name) AS organizer_name
       FROM registrations r JOIN events e ON e.id = r.event_id JOIN organizers o ON o.id = r.organizer_id
      WHERE ${where} = $1`,
    [value],
  );

const when = (p: PaymentInfo) => `${formatDay(p.starts_at)}, ${formatTimeRange(p.starts_at, p.ends_at)} · ${p.venue}`;
const cupos = (n: number) => `${n} ${n === 1 ? "cupo" : "cupos"}`;

/** Pago enviado: al jugador (si dejó correo) y a quien organiza. */
export async function notifyPaymentSubmitted(code: string, origin: string) {
  const p = await paymentInfo("r.code", code);
  if (!p) return 0;
  const mails: Mail[] = [
    {
      to: p.organizer_email,
      subject: `Nuevo pago por validar: ${p.payer_name} · ${p.event_name}`,
      lines: [
        `${p.payer_name} pagó ${formatMoney(p.amount_cents)} por ${cupos(p.spots)} en «${p.event_name}» (${when(p)}).`,
        `${p.method === "YAPE" ? "Yape" : "Plin"}, operación ${p.operation_number}. Revisa que el pago te haya llegado antes de aprobarlo.`,
      ],
      action: { label: "Revisar el pago", url: `${origin}/panel/eventos/${p.event_id}` },
    },
  ];
  if (p.email) {
    mails.push({
      to: p.email,
      subject: `Recibimos tu pago · ${p.event_name}`,
      lines: [
        `Hola ${p.payer_name}, recibimos tu pago de ${formatMoney(p.amount_cents)} para «${p.event_name}» (${when(p)}).`,
        `${p.organizer_name} tiene que confirmarlo. Te avisaremos por aquí cuando lo apruebe; mientras tanto tu cupo queda separado.`,
      ],
      action: { label: "Ver el estado de mi pago", url: `${origin}/p/${p.code}` },
    });
  }
  return sendMails(mails);
}

/** Pago revisado: al jugador, si dejó correo. */
export async function notifyPaymentReviewed(registrationId: string, origin: string) {
  const p = await paymentInfo("r.id", registrationId);
  if (!p?.email || p.status === "PENDING") return 0;
  const approved = p.status === "APPROVED";
  return sendMails([
    {
      to: p.email,
      subject: approved ? `¡Ya estás en la lista! · ${p.event_name}` : `Tu pago no fue aprobado · ${p.event_name}`,
      lines: approved
        ? [`${p.organizer_name} confirmó tu pago. Ya eres parte de «${p.event_name}» (${when(p)}). ¡Nos vemos en la cancha!`]
        : [`${p.organizer_name} no pudo confirmar tu pago para «${p.event_name}».`, `Motivo: ${p.reject_reason ?? "sin detalle"}.`, "Si crees que es un error, escríbele directamente."],
      action: { label: "Ver mi pago", url: `${origin}/p/${p.code}` },
    },
  ]);
}

/** Pago de un plan de Al Toque: a las cuentas de la empresa (OWNER_EMAILS). */
export async function notifyPlanPayment(paymentId: string, origin: string) {
  const owners = env().OWNER_EMAILS;
  if (owners.length === 0) return 0;
  const p = await queryOne<{ plan: Plan; amount_cents: number; method: string; operation_number: string; name: string; email: string }>(
    `SELECT p.plan, p.amount_cents, p.method, p.operation_number, o.name, o.email
       FROM subscription_payments p JOIN organizers o ON o.id = p.organizer_id WHERE p.id = $1`,
    [paymentId],
  );
  if (!p) return 0;
  return sendMails(
    owners.map((to) => ({
      to,
      subject: `Pago de plan por validar: ${PLAN_LABELS[p.plan]} · ${p.name}`,
      lines: [
        `${p.name} (${p.email}) pagó ${formatMoney(p.amount_cents)} por el ${PLAN_LABELS[p.plan].toLowerCase()}.`,
        `${p.method === "YAPE" ? "Yape" : "Plin"}, operación ${p.operation_number}. Confirma que te llegó antes de aprobarlo.`,
      ],
      action: { label: "Revisar en Al Toque", url: `${origin}/admin` },
    })),
  );
}
