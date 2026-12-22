import "server-only";
import { queryOne } from "./db";
import { env } from "./env";
import { sendMails, type Mail } from "./mail";
import { eventRoster } from "./registrations";
import { listEventTeams } from "./events";
import { formatCourt, formatDay, formatMoney, formatTimeRange } from "@/lib/format";
import { entryMark, publicName, rosterEntries, teamLabel } from "@/lib/share-text";
import { METHOD_LABELS, PLAN_LABELS, type Plan } from "@/lib/validators";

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
  operation_number: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reject_reason: string | null;
  event_id: string;
  event_name: string;
  venue: string;
  field_label: string | null;
  court_label: string | null;
  starts_at: Date;
  ends_at: Date;
  organizer_email: string;
  organizer_name: string;
}

const paymentInfo = (where: string, value: string) =>
  queryOne<PaymentInfo>(
    `SELECT r.id, r.code, r.payer_name, r.email, r.spots, r.amount_cents, r.method, r.operation_number, r.status, r.reject_reason,
            e.id AS event_id, e.name AS event_name, e.venue, e.field_label, e.court_label, e.starts_at, e.ends_at,
            o.email AS organizer_email, COALESCE(o.holder_name, o.name) AS organizer_name
       FROM registrations r JOIN events e ON e.id = r.event_id JOIN organizers o ON o.id = r.organizer_id
      WHERE ${where} = $1`,
    [value],
  );

const place = (p: PaymentInfo) => [p.venue, formatCourt(p.field_label, p.court_label)].filter(Boolean).join(" · ");
const cupos = (n: number) => `${n} ${n === 1 ? "cupo" : "cupos"}`;
const first = (name: string) => name.trim().split(/\s+/)[0]!;

/** Datos del partido y del pago para la tabla del correo. */
const matchDetails = (p: PaymentInfo): [string, string][] => [
  ["Partido", p.event_name],
  ["Cuándo", `${formatDay(p.starts_at)}, ${formatTimeRange(p.starts_at, p.ends_at)}`],
  ["Dónde", place(p)],
  ["Pagaste", `${formatMoney(p.amount_cents)} (${cupos(p.spots)})`],
];

/** Pago enviado: al jugador (si dejó correo) y a quien organiza. */
export async function notifyPaymentSubmitted(code: string, origin: string) {
  const p = await paymentInfo("r.code", code);
  if (!p) return 0;
  const method = METHOD_LABELS[p.method] ?? p.method;
  const mails: Mail[] = [
    {
      to: p.organizer_email,
      subject: `💰 Nuevo pago por validar: ${p.payer_name} · ${p.event_name}`,
      title: "Tienes un pago por validar",
      lines: [
        `**${p.payer_name}** pagó **${formatMoney(p.amount_cents)}** por ${cupos(p.spots)} en «${p.event_name}».`,
        `Abre tu app de ${method} y **confirma que el dinero te llegó** antes de aprobarlo.`,
      ],
      details: [
        ["Medio", method],
        ["N.º de operación", p.operation_number ?? "—"],
        ["Partido", `${formatDay(p.starts_at)}, ${formatTimeRange(p.starts_at, p.ends_at)}`],
      ],
      action: { label: "Revisar y aprobar", url: `${origin}/panel/eventos/${p.event_id}` },
      note: "Recibes este correo porque organizas este partido en Al Toque Deportes.",
    },
  ];
  if (p.email) {
    mails.push({
      to: p.email,
      subject: `⏳ Recibimos tu pago · ${p.event_name}`,
      title: `¡Listo, ${first(p.payer_name)}! Recibimos tu pago`,
      lines: [
        `**${p.organizer_name}** tiene que confirmar que le llegó. **Tu cupo ya está separado** mientras tanto.`,
        "Te escribimos apenas lo confirme. También puedes ver el estado cuando quieras:",
      ],
      details: matchDetails(p),
      action: { label: "Ver el estado de mi pago", url: `${origin}/p/${p.code}` },
    });
  }
  return sendMails(mails);
}

/** Pago revisado: al jugador, si dejó correo. Si fue aprobado, va con la lista de quiénes van. */
export async function notifyPaymentReviewed(registrationId: string, origin: string) {
  const p = await paymentInfo("r.id", registrationId);
  if (!p?.email || p.status === "PENDING") return 0;
  if (p.status === "REJECTED") {
    return sendMails([
      {
        to: p.email,
        subject: `❌ Tu pago no fue aprobado · ${p.event_name}`,
        title: "Tu pago no fue aprobado",
        lines: [
          `${p.organizer_name} no pudo confirmar tu pago para «${p.event_name}».`,
          `**Motivo:** ${p.reject_reason ?? "sin detalle"}.`,
          "Si crees que es un error, escríbele directamente. Tu cupo quedó libre.",
        ],
        action: { label: "Ver mi pago", url: `${origin}/p/${p.code}` },
      },
    ]);
  }
  const [roster, teams] = await Promise.all([eventRoster(p.event_id), listEventTeams(p.event_id)]);
  const players = rosterEntries(roster).map((e) => `${publicName(e.name)}${e.keeper ? " 🧤" : ""} ${entryMark(e)}`);
  const rivals = teams.filter((t) => t.full_paid).map((t, i) => teamLabel(t, i));
  return sendMails([
    {
      to: p.email,
      subject: `✅ ¡Ya estás en la lista! · ${p.event_name}`,
      title: `¡Pago confirmado, ${first(p.payer_name)}! ⚽`,
      lines: [`**${p.organizer_name}** confirmó tu pago. **Ya eres parte del partido.** ¡Nos vemos en la cancha!`],
      details: matchDetails(p),
      list: players.length
        ? { title: `Quiénes van (${players.length})${rivals.length ? ` · Rival: ${rivals.join(", ")}` : ""}`, items: players }
        : undefined,
      action: { label: "Ver la lista y cómo llegar", url: `${origin}/p/${p.code}` },
    },
  ]);
}

/** Pago de un plan de Al Toque Deportes: a las cuentas de la empresa (OWNER_EMAILS). */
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
      subject: `💰 Pago de plan por validar: ${PLAN_LABELS[p.plan]} · ${p.name}`,
      title: "Un organizador pagó su plan",
      lines: [`**${p.name}** (${p.email}) pagó **${formatMoney(p.amount_cents)}** por el ${PLAN_LABELS[p.plan].toLowerCase()}.`, "**Confirma que te llegó** antes de aprobarlo."],
      details: [
        ["Medio", METHOD_LABELS[p.method] ?? p.method],
        ["N.º de operación", p.operation_number],
      ],
      action: { label: "Revisar en Al Toque Deportes", url: `${origin}/admin` },
      note: "Recibes este correo porque administras Al Toque Deportes.",
    })),
  );
}
