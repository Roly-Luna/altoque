import "server-only";
import { isUniqueViolation, query, queryOne, transaction, type Client } from "./db";
import { AppError, invalidState, notFound } from "./errors";
import { trackAction } from "./metrics";
import { assertUuid, parse } from "./validate";
import { parseMoneyToCents, formatMoney } from "@/lib/format";
import { planStatus } from "@/lib/plan-status";
import { organizerGrantSchema, planPaymentSchema, reviewSchema, settingsSchema, type Plan } from "@/lib/validators";
import { env } from "./env";
import type { Organizer } from "./session";

// Suscripción de los organizadores a Al Toque Fútbol. Se paga por Yape o Plin a la cuenta de la empresa,
// con captura, y la empresa lo aprueba a mano en /admin: no hay verificación bancaria automática.

export interface Settings {
  holder_name: string | null;
  yape_phone: string | null;
  plin_phone: string | null;
  qr_v: number | null;
  price_month_cents: number;
  price_event_cents: number;
  price_tournament_cents: number;
  /** Días de prueba gratis de las cuentas nuevas. */
  trial_days: number;
}

export async function getSettings(): Promise<Settings> {
  const row = (await queryOne<Omit<Settings, "trial_days"> & { trial_days: number | null }>(
    `SELECT holder_name, yape_phone, plin_phone, octet_length(qr_image) AS qr_v, price_month_cents, price_event_cents, price_tournament_cents, trial_days
       FROM app_settings WHERE id = 1`,
  ))!;
  return { ...row, trial_days: row.trial_days ?? env().TRIAL_DAYS };
}

/** Días de prueba para una cuenta nueva: lo que eligió la empresa en Ajustes o, si no, TRIAL_DAYS. */
export async function trialDays(): Promise<number> {
  const row = await queryOne<{ trial_days: number | null }>(`SELECT trial_days FROM app_settings WHERE id = 1`);
  return row?.trial_days ?? env().TRIAL_DAYS;
}

/**
 * Días gratis para mostrar en la web. null = no se sabe (al compilar, o si la base de datos falla):
 * la página usa entonces un texto que vale siempre, en vez de un número que podría ser falso.
 */
export async function publicTrialDays(): Promise<number | null> {
  if (process.env.NEXT_PHASE === "phase-production-build") return null;
  return trialDays().catch(() => null);
}

export const planPrices = (s: Settings): Record<Plan, number> => ({
  MONTH: s.price_month_cents,
  EVENT: s.price_event_cents,
  TOURNAMENT: s.price_tournament_cents,
});

export const canCharge = (s: Pick<Settings, "yape_phone" | "plin_phone">) => !!s.yape_phone || !!s.plin_phone;

export async function updateSettings(input: unknown) {
  const d = parse(settingsSchema, input);
  return transaction(async (client) => {
    await client.query(
      `UPDATE app_settings SET holder_name=$1, yape_phone=$2, plin_phone=$3, price_month_cents=$4, price_event_cents=$5, price_tournament_cents=$6, trial_days=COALESCE($7, trial_days) WHERE id = 1`,
      [d.holderName, d.yapePhone, d.plinPhone, parseMoneyToCents(d.priceMonth), parseMoneyToCents(d.priceEvent), parseMoneyToCents(d.priceTournament), d.trialDays ?? null],
    );
    // Quienes están en su prueba ahora (sin plan pagado) pasan a tener la nueva duración, contada desde que crearon su cuenta.
    const updated = d.applyToTrials && d.trialDays !== undefined
      ? await client.query(
          `UPDATE organizers SET trial_ends_at = created_at + make_interval(days => $1)
            WHERE trial_ends_at > now() AND (paid_until IS NULL OR paid_until <= now())`,
          [d.trialDays],
        )
      : null;
    return { ok: true, trialsUpdated: updated?.rowCount ?? 0 };
  });
}

/** La empresa regala (o quita) días de prueba o pases a un organizador. */
export async function grantOrganizer(organizerId: string, input: unknown) {
  assertUuid(organizerId, "El organizador");
  const d = parse(organizerGrantSchema, input);
  const row =
    d.action === "trial"
      ? await queryOne<{ trial_ends_at: Date }>(
          `UPDATE organizers SET trial_ends_at = CASE WHEN $2 > 0 THEN GREATEST(trial_ends_at, now()) ELSE trial_ends_at END + make_interval(days => $2)
            WHERE id = $1 RETURNING trial_ends_at`,
          [organizerId, d.days],
        )
      : await queryOne<{ trial_ends_at: Date }>(
          `UPDATE organizers SET event_credits = event_credits + $2, tournament_credits = tournament_credits + $3 WHERE id = $1 RETURNING trial_ends_at`,
          [organizerId, d.events, d.tournaments],
        );
  if (!row) throw notFound("El organizador");
  return { ok: true };
}

export async function setCompanyQr(image: { buffer: Buffer; mime: string } | null) {
  await query(`UPDATE app_settings SET qr_image = $1, qr_mime = $2 WHERE id = 1`, [image?.buffer ?? null, image?.mime ?? null]);
}

export async function getCompanyQr() {
  const row = await queryOne<{ qr_image: Buffer; qr_mime: string }>(`SELECT qr_image, qr_mime FROM app_settings WHERE id = 1 AND qr_image IS NOT NULL`);
  if (!row) throw notFound("El QR");
  return row;
}

// --- Límite al crear ---------------------------------------------------------------------------

type Pass = "EVENT" | "TOURNAMENT";
const CREDIT: Record<Pass, string> = { EVENT: "event_credits", TOURNAMENT: "tournament_credits" };

/**
 * Permite crear con la prueba gratis, el plan mensual o un pase (que se descuenta aquí mismo).
 * Devuelve true si usó un pase. Si la empresa aún no registró dónde recibir pagos, no bloquea a nadie.
 */
export async function requirePass(client: Client, organizer: Organizer, pass: Pass): Promise<boolean> {
  if (planStatus(organizer).unlimited) return false;
  const used = await client.query(`UPDATE organizers SET ${CREDIT[pass]} = ${CREDIT[pass]} - 1 WHERE id = $1 AND ${CREDIT[pass]} > 0`, [organizer.id]);
  if (used.rowCount) return true;
  const { rows } = await client.query<Settings>(`SELECT yape_phone, plin_phone FROM app_settings WHERE id = 1`);
  if (!canCharge(rows[0]!)) return false;
  throw new AppError(
    "PLAN_REQUIRED",
    `Para seguir creando, elige el plan mensual o un pase por ${pass === "EVENT" ? "versus" : "torneo"} en «Mi plan».`,
  );
}

export async function refundPass(client: Client, organizerId: string, pass: Pass) {
  await client.query(`UPDATE organizers SET ${CREDIT[pass]} = ${CREDIT[pass]} + 1 WHERE id = $1`, [organizerId]);
}

// --- Pagos -------------------------------------------------------------------------------------

export interface PlanPayment {
  id: string;
  plan: Plan;
  amount_cents: number;
  method: "YAPE" | "PLIN";
  operation_number: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reject_reason: string | null;
  has_receipt: boolean;
  created_at: Date;
}
const COLUMNS = `p.id, p.plan, p.amount_cents, p.method, p.operation_number, p.status, p.reject_reason, p.receipt IS NOT NULL AS has_receipt, p.created_at`;

export async function submitPlanPayment(organizer: Organizer, input: unknown, receipt: { buffer: Buffer; mime: string }) {
  const data = parse(planPaymentSchema, input);
  const settings = await getSettings();
  if (!(data.method === "YAPE" ? settings.yape_phone : settings.plin_phone)) throw invalidState("Ese medio de pago no está disponible.");
  const price = planPrices(settings)[data.plan];
  if (data.receiptAmountCents !== price) {
    throw new AppError("VALIDATION_ERROR", `Tu captura muestra ${formatMoney(data.receiptAmountCents)}, pero el plan cuesta ${formatMoney(price)}.`, {
      receiptAmountCents: "El monto no coincide",
    });
  }
  try {
    const sent = await queryOne<{ id: string }>(
      `INSERT INTO subscription_payments (organizer_id, plan, amount_cents, method, operation_number, receipt, receipt_mime)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [organizer.id, data.plan, price, data.method, data.operationNumber, receipt.buffer, receipt.mime],
    );
    await trackAction("plan_enviado");
    return sent;
  } catch (error) {
    if (isUniqueViolation(error, "subscription_payments_one_pending")) throw new AppError("CONFLICT", "Ya tienes un pago en revisión. Espera a que lo confirmemos.");
    if (isUniqueViolation(error)) throw new AppError("CONFLICT", "Ese número de operación ya fue registrado. Revisa tu captura.", { operationNumber: "Ya registrado" });
    throw error;
  }
}

export async function listPlanPayments(organizerId: string) {
  return query<PlanPayment>(`SELECT ${COLUMNS} FROM subscription_payments p WHERE p.organizer_id = $1 ORDER BY p.created_at DESC LIMIT 20`, [organizerId]);
}

// --- Administración (cuenta de la empresa) -------------------------------------------------------

export interface AdminPayment extends PlanPayment {
  organizer_name: string;
  organizer_email: string;
}

export async function listAllPlanPayments() {
  return query<AdminPayment>(
    `SELECT ${COLUMNS}, o.name AS organizer_name, o.email AS organizer_email
       FROM subscription_payments p JOIN organizers o ON o.id = p.organizer_id
      ORDER BY (p.status = 'PENDING') DESC, p.created_at DESC LIMIT 100`,
  );
}

export async function reviewPlanPayment(paymentId: string, input: unknown) {
  assertUuid(paymentId, "El pago");
  const { decision, reason } = parse(reviewSchema, input);
  return transaction(async (client) => {
    // El filtro por PENDING evita que un doble clic active el plan dos veces.
    const { rows } = await client.query<{ organizer_id: string; plan: Plan }>(
      `UPDATE subscription_payments SET status = $2, reject_reason = $3, reviewed_at = now()
        WHERE id = $1 AND status = 'PENDING' RETURNING organizer_id, plan`,
      [paymentId, decision === "approve" ? "APPROVED" : "REJECTED", decision === "reject" ? reason : null],
    );
    const payment = rows[0];
    if (!payment) throw invalidState("Este pago ya fue revisado o no existe.");
    if (decision === "approve") {
      if (payment.plan === "MONTH") {
        // Se suma a lo que le quede de prueba o de plan: pagar antes no hace perder días.
        await client.query(`UPDATE organizers SET paid_until = greatest(now(), trial_ends_at, paid_until) + interval '1 month' WHERE id = $1`, [payment.organizer_id]);
      } else await refundPass(client, payment.organizer_id, payment.plan);
    }
    return { ok: true };
  });
}

export async function getPlanReceipt(paymentId: string) {
  assertUuid(paymentId, "El comprobante");
  const row = await queryOne<{ receipt: Buffer; receipt_mime: string }>(`SELECT receipt, receipt_mime FROM subscription_payments WHERE id = $1 AND receipt IS NOT NULL`, [paymentId]);
  if (!row) throw notFound("El comprobante");
  return { buffer: row.receipt, mime: row.receipt_mime };
}

export interface AdminOrganizer {
  id: string;
  name: string;
  email: string;
  created_at: Date;
  trial_ends_at: Date;
  paid_until: Date | null;
  event_credits: number;
  tournament_credits: number;
  events: number;
  tournaments: number;
}

export async function listOrganizers(search = "") {
  return query<AdminOrganizer>(
    `SELECT o.id, o.name, o.email, o.created_at, o.trial_ends_at, o.paid_until, o.event_credits, o.tournament_credits,
            (SELECT count(*)::int FROM events e WHERE e.organizer_id = o.id) AS events,
            (SELECT count(*)::int FROM tournaments t WHERE t.organizer_id = o.id) AS tournaments
       FROM organizers o
      WHERE $1 = '' OR strpos(lower(o.name || ' ' || o.email), lower($1)) > 0
      ORDER BY o.created_at DESC LIMIT 200`,
    [search.trim().slice(0, 60)],
  );
}

export async function adminSummary() {
  return (await queryOne<{
    organizers: number;
    trial: number;
    paying: number;
    pending: number;
    month_cents: number;
    new_week: number;
    events_month: number;
    players_month: number;
    tournaments_month: number;
  }>(
    `SELECT (SELECT count(*)::int FROM organizers) AS organizers,
            (SELECT count(*)::int FROM organizers WHERE created_at > now() - interval '7 days') AS new_week,
            (SELECT count(*)::int FROM events WHERE starts_at >= date_trunc('month', now() AT TIME ZONE 'America/Lima') AT TIME ZONE 'America/Lima') AS events_month,
            (SELECT count(*)::int FROM tournaments WHERE starts_at >= date_trunc('month', now() AT TIME ZONE 'America/Lima') AT TIME ZONE 'America/Lima') AS tournaments_month,
            (SELECT COALESCE(sum(spots),0)::int FROM registrations WHERE status = 'APPROVED'
              AND created_at >= date_trunc('month', now() AT TIME ZONE 'America/Lima') AT TIME ZONE 'America/Lima') AS players_month,
            (SELECT count(*)::int FROM organizers WHERE trial_ends_at > now() AND (paid_until IS NULL OR paid_until <= now())) AS trial,
            (SELECT count(*)::int FROM organizers WHERE paid_until > now()) AS paying,
            (SELECT count(*)::int FROM subscription_payments WHERE status = 'PENDING') AS pending,
            (SELECT COALESCE(sum(amount_cents),0)::int FROM subscription_payments
              WHERE status = 'APPROVED' AND reviewed_at >= date_trunc('month', now() AT TIME ZONE 'America/Lima') AT TIME ZONE 'America/Lima') AS month_cents`,
  ))!;
}
