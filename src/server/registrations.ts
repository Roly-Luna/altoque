import "server-only";
import { isUniqueViolation, query, queryOne, transaction } from "./db";
import { AppError, invalidState, notFound } from "./errors";
import { randomCode } from "./ids";
import { assertUuid, parse } from "./validate";
import { env } from "./env";
import { checkoutSchema, reviewSchema } from "@/lib/validators";
import { formatMoney, guestNames } from "@/lib/format";

// Pago de un participante SIN cuenta. No hay reservas: el cupo existe solo cuando se envía
// el pago (captura + número de operación). La organizadora lo aprueba o rechaza; si lo
// rechaza, el cupo vuelve a quedar libre.

export interface RegistrationRow {
  id: string;
  event_id: string;
  code: string;
  payer_name: string;
  doc_type: string;
  doc_number: string;
  spots: number;
  guest_names: string[];
  amount_cents: number;
  method: "YAPE" | "PLIN";
  operation_number: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  reject_reason: string | null;
  has_receipt: boolean;
  /** Contacto opcional del jugador: solo lo ve quien organiza. */
  phone: string | null;
  email: string | null;
  created_at: Date;
  reviewed_at: Date | null;
}

export async function submitPayment(slug: string, input: unknown, receipt: { buffer: Buffer; mime: string }) {
  const data = parse(checkoutSchema, input);
  const guests = guestNames(data.guests, data.spots);
  try {
    return await transaction(async (client) => {
      // Bloquea el evento: dos pagos simultáneos no pueden tomar el mismo cupo.
      const { rows } = await client.query<{
        id: string;
        organizer_id: string;
        status: string;
        starts_at: Date;
        price_cents: number;
        capacity: number;
        yape_phone: string | null;
        plin_phone: string | null;
      }>(
        `SELECT e.id, e.organizer_id, e.status, e.starts_at, e.price_cents, e.capacity, o.yape_phone, o.plin_phone
           FROM events e JOIN organizers o ON o.id = e.organizer_id
          WHERE e.slug = $1 FOR UPDATE OF e`,
        [slug],
      );
      const event = rows[0];
      if (!event) throw notFound("El evento");
      if (event.status !== "OPEN" || event.starts_at <= new Date()) throw invalidState("Este evento ya no recibe pagos.");
      if ((data.method === "YAPE" && !event.yape_phone) || (data.method === "PLIN" && !event.plin_phone)) {
        throw new AppError("VALIDATION_ERROR", "Quien organiza no recibe pagos por ese medio.", { method: "Medio no disponible" });
      }
      const taken = await client.query<{ taken: number }>(
        `SELECT COALESCE(SUM(spots),0)::int AS taken FROM registrations WHERE event_id = $1 AND status IN ('PENDING','APPROVED')`,
        [event.id],
      );
      const free = event.capacity - taken.rows[0]!.taken;
      if (free <= 0) throw new AppError("EVENT_FULL", "Ya no quedan cupos para este evento.");
      if (data.spots > free) {
        throw new AppError("EVENT_FULL", `Solo quedan ${free} cupo(s). Reduce la cantidad.`, { spots: `Máximo ${free}` });
      }
      const total = event.price_cents * data.spots;
      if (data.receiptAmountCents !== total) {
        throw new AppError("VALIDATION_ERROR", `Tu captura muestra ${formatMoney(data.receiptAmountCents)}, pero el total es ${formatMoney(total)}.`, {
          receiptAmountCents: "El monto no coincide",
        });
      }
      const inserted = await client.query<{ code: string }>(
        `INSERT INTO registrations
           (event_id, organizer_id, code, payer_name, doc_type, doc_number, spots, guest_names, amount_cents,
            method, operation_number, receipt, receipt_mime, email, phone, terms_accepted_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15, now())
         RETURNING code`,
        [
          event.id,
          event.organizer_id,
          randomCode(10),
          data.fullName,
          data.docType,
          data.docNumber,
          data.spots,
          guests,
          total,
          data.method,
          data.operationNumber,
          receipt.buffer,
          receipt.mime,
          data.email,
          data.phone,
        ],
      );
      return { code: inserted.rows[0]!.code };
    });
  } catch (error) {
    if (isUniqueViolation(error, "registrations_operation_unique")) {
      throw new AppError("CONFLICT", "Ese número de operación ya fue registrado. Revisa tu captura.", {
        operationNumber: "Ya registrado",
      });
    }
    throw error;
  }
}

/** Estado del pago para el participante (enlace con código, sin cuenta). Oculta el documento. */
export async function getPaymentByCode(code: string) {
  if (!/^[2-9A-HJKMNP-Z]{10}$/.test(code)) return null;
  return queryOne<{
    code: string;
    payer_name: string;
    doc_type: string;
    doc_last: string;
    spots: number;
    guest_names: string[];
    amount_cents: number;
    method: string;
    operation_number: string;
    status: RegistrationRow["status"];
    reject_reason: string | null;
    created_at: Date;
    event_name: string;
    event_slug: string;
    venue: string;
    field_label: string | null;
    court_label: string | null;
    starts_at: Date;
    ends_at: Date;
  }>(
    `SELECT r.code, r.payer_name, r.doc_type, right(r.doc_number, 3) AS doc_last, r.spots, r.guest_names, r.amount_cents,
            r.method, r.operation_number, r.status, r.reject_reason, r.created_at,
            e.name AS event_name, e.slug AS event_slug, e.venue, e.field_label, e.court_label, e.starts_at, e.ends_at
       FROM registrations r JOIN events e ON e.id = r.event_id
      WHERE r.code = $1`,
    [code],
  );
}

export async function listRegistrations(organizerId: string, eventId: string) {
  assertUuid(eventId, "El evento");
  return query<RegistrationRow>(
    `SELECT id, event_id, code, payer_name, doc_type, doc_number, spots, guest_names, amount_cents, method,
            operation_number, status, reject_reason, receipt IS NOT NULL AS has_receipt, phone, email, created_at, reviewed_at
       FROM registrations WHERE event_id = $1 AND organizer_id = $2
      ORDER BY (status = 'PENDING') DESC, created_at ASC`,
    [eventId, organizerId],
  );
}

export async function reviewPayment(organizerId: string, registrationId: string, input: unknown) {
  assertUuid(registrationId, "El pago");
  const { decision, reason } = parse(reviewSchema, input);
  const updated = await queryOne<{ id: string; status: string }>(
    `UPDATE registrations
        SET status = $3, reject_reason = $4, reviewed_at = now()
      WHERE id = $1 AND organizer_id = $2 AND status = 'PENDING'
      RETURNING id, status`,
    [registrationId, organizerId, decision === "approve" ? "APPROVED" : "REJECTED", decision === "reject" ? reason : null],
  );
  if (!updated) {
    const exists = await queryOne(`SELECT 1 FROM registrations WHERE id = $1 AND organizer_id = $2`, [registrationId, organizerId]);
    if (!exists) throw notFound("El pago");
    throw invalidState("Este pago ya fue revisado.");
  }
  return updated;
}

export async function getReceipt(organizerId: string, registrationId: string) {
  assertUuid(registrationId, "El comprobante");
  const row = await queryOne<{ receipt: Buffer | null; receipt_mime: string | null }>(
    `SELECT receipt, receipt_mime FROM registrations WHERE id = $1 AND organizer_id = $2`,
    [registrationId, organizerId],
  );
  if (!row?.receipt || !row.receipt_mime) throw notFound("El comprobante");
  return { buffer: row.receipt, mime: row.receipt_mime };
}

/**
 * Borra las capturas de eventos que terminaron hace más de RECEIPT_RETENTION_DAYS días, de todos los
 * organizadores (el registro del pago se conserva). Corre al abrir cualquier panel: sin tareas programadas.
 */
export async function purgeOldReceipts() {
  const rows = await query<{ id: string }>(
    `UPDATE registrations r SET receipt = NULL, receipt_mime = NULL
       FROM events e
      WHERE r.event_id = e.id AND r.receipt IS NOT NULL
        AND e.ends_at < now() - make_interval(days => $1)
      RETURNING r.id`,
    [env().RECEIPT_RETENTION_DAYS],
  );
  return rows.length;
}
