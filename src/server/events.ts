import "server-only";
import { query, queryOne, transaction } from "./db";
import { AppError, invalidState, notFound } from "./errors";
import { eventSlug } from "./ids";
import { assertUuid, parse } from "./validate";
import { trialStatus } from "./organizers";
import type { Organizer } from "./session";
import { eventSchema, eventStatusSchema } from "@/lib/validators";
import { limaDateTime, parseMoneyToCents } from "@/lib/format";

export interface EventRow {
  id: string;
  organizer_id: string;
  slug: string;
  name: string;
  venue: string;
  address: string | null;
  district: string | null;
  starts_at: Date;
  ends_at: Date;
  price_cents: number;
  capacity: number;
  notes: string | null;
  status: "OPEN" | "CLOSED" | "CANCELED";
  created_at: Date;
}

export interface EventWithStats extends EventRow {
  taken: number; // cupos pagados (en validación + aprobados)
  approved_cents: number;
  pending_count: number;
}

const STATS = `
  COALESCE(SUM(r.spots) FILTER (WHERE r.status IN ('PENDING','APPROVED')), 0)::int AS taken,
  COALESCE(SUM(r.amount_cents) FILTER (WHERE r.status = 'APPROVED'), 0)::int AS approved_cents,
  COUNT(r.id) FILTER (WHERE r.status = 'PENDING')::int AS pending_count`;

function toTimes(date: string, startTime: string, endTime: string) {
  const startsAt = limaDateTime(date, startTime);
  let endsAt = limaDateTime(date, endTime);
  // Una pichanga de 22:00 a 00:00 termina al día siguiente.
  if (endsAt <= startsAt) endsAt = new Date(endsAt.getTime() + 86_400_000);
  return { startsAt, endsAt };
}

function assertCanCreate(organizer: Organizer) {
  if (!organizer.yape_phone && !organizer.plin_phone) {
    throw new AppError("INVALID_STATE", "Primero registra tu número de Yape o Plin en «Cobros», para que los participantes puedan pagarte.");
  }
  if (trialStatus(organizer.trial_ends_at).blocked) {
    throw new AppError("FORBIDDEN", "Tu prueba gratuita terminó. Escríbenos para activar tu plan.");
  }
}

export async function createEvent(organizer: Organizer, input: unknown) {
  assertCanCreate(organizer);
  const data = parse(eventSchema, input);
  const { startsAt, endsAt } = toTimes(data.date, data.startTime, data.endTime);
  if (startsAt <= new Date()) throw new AppError("VALIDATION_ERROR", "La fecha y hora deben ser futuras.", { date: "Elige una fecha futura" });
  return (await queryOne<EventRow>(
    `INSERT INTO events (organizer_id, slug, name, venue, address, district, starts_at, ends_at, price_cents, capacity, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [
      organizer.id,
      eventSlug(data.name),
      data.name,
      data.venue,
      data.address,
      data.district,
      startsAt,
      endsAt,
      parseMoneyToCents(data.price),
      data.capacity,
      data.notes,
    ],
  ))!;
}

export async function updateEvent(organizer: Organizer, eventId: string, input: unknown) {
  const event = await getOwnedEvent(organizer.id, eventId);
  const data = parse(eventSchema, input);
  const { startsAt, endsAt } = toTimes(data.date, data.startTime, data.endTime);
  const priceCents = parseMoneyToCents(data.price);
  return transaction(async (client) => {
    await client.query(`SELECT id FROM events WHERE id = $1 FOR UPDATE`, [eventId]);
    const { rows } = await client.query<{ taken: number; paid: number }>(
      `SELECT COALESCE(SUM(spots) FILTER (WHERE status IN ('PENDING','APPROVED')),0)::int AS taken,
              COUNT(*)::int AS paid
         FROM registrations WHERE event_id = $1`,
      [eventId],
    );
    const { taken, paid } = rows[0]!;
    if (data.capacity < taken) {
      throw new AppError("VALIDATION_ERROR", `Ya hay ${taken} cupos pagados; no puedes bajar de ese número.`, { capacity: `Mínimo ${taken}` });
    }
    if (paid > 0 && priceCents !== event.price_cents) {
      throw new AppError("VALIDATION_ERROR", "El evento ya tiene pagos: no se puede cambiar el precio.", { price: "No se puede cambiar" });
    }
    const updated = await client.query<EventRow>(
      `UPDATE events SET name=$2, venue=$3, address=$4, district=$5, starts_at=$6, ends_at=$7, price_cents=$8, capacity=$9, notes=$10
        WHERE id = $1 RETURNING *`,
      [eventId, data.name, data.venue, data.address, data.district, startsAt, endsAt, priceCents, data.capacity, data.notes],
    );
    return updated.rows[0]!;
  });
}

export async function changeEventStatus(organizer: Organizer, eventId: string, input: unknown) {
  const { action } = parse(eventStatusSchema, input);
  const event = await getOwnedEvent(organizer.id, eventId);
  const next = { close: "CLOSED", reopen: "OPEN", cancel: "CANCELED" }[action];
  if (event.status === "CANCELED") throw invalidState("El evento está cancelado.");
  if (action === "reopen" && event.starts_at <= new Date()) throw invalidState("El evento ya empezó; no se puede reabrir.");
  return (await queryOne<EventRow>(`UPDATE events SET status = $2 WHERE id = $1 RETURNING *`, [eventId, next]))!;
}

export async function getOwnedEvent(organizerId: string, eventId: string): Promise<EventRow> {
  assertUuid(eventId, "El evento");
  const event = await queryOne<EventRow>(`SELECT * FROM events WHERE id = $1 AND organizer_id = $2`, [eventId, organizerId]);
  if (!event) throw notFound("El evento");
  return event;
}

export async function getOwnedEventWithStats(organizerId: string, eventId: string): Promise<EventWithStats> {
  assertUuid(eventId, "El evento");
  const event = await queryOne<EventWithStats>(
    `SELECT e.*, ${STATS} FROM events e LEFT JOIN registrations r ON r.event_id = e.id
      WHERE e.id = $1 AND e.organizer_id = $2 GROUP BY e.id`,
    [eventId, organizerId],
  );
  if (!event) throw notFound("El evento");
  return event;
}

/** Eventos de la organizadora: próximos primero; los pasados al final (máx. 30 para no cargar de más). */
export async function listEvents(organizerId: string) {
  const rows = await query<EventWithStats>(
    `SELECT e.*, ${STATS} FROM events e LEFT JOIN registrations r ON r.event_id = e.id
      WHERE e.organizer_id = $1 AND e.starts_at > now() - interval '90 days'
      GROUP BY e.id ORDER BY e.starts_at DESC LIMIT 60`,
    [organizerId],
  );
  const now = Date.now();
  const upcoming = rows.filter((e) => e.ends_at.getTime() > now).reverse();
  const past = rows.filter((e) => e.ends_at.getTime() <= now).slice(0, 30);
  return { upcoming, past };
}

/** Resumen del mes (calculado al vuelo; no se guardan estadísticas en la BD). */
export async function monthSummary(organizerId: string) {
  return (await queryOne<{ approved_cents: number; spots: number; pending: number }>(
    `SELECT COALESCE(SUM(amount_cents) FILTER (WHERE status='APPROVED'),0)::int AS approved_cents,
            COALESCE(SUM(spots) FILTER (WHERE status='APPROVED'),0)::int AS spots,
            COUNT(*) FILTER (WHERE status='PENDING')::int AS pending
       FROM registrations
      WHERE organizer_id = $1 AND created_at >= date_trunc('month', now() AT TIME ZONE 'America/Lima') AT TIME ZONE 'America/Lima'`,
    [organizerId],
  ))!;
}

export interface PublicEvent {
  id: string;
  organizer_id: string;
  slug: string;
  name: string;
  venue: string;
  address: string | null;
  district: string | null;
  starts_at: Date;
  ends_at: Date;
  price_cents: number;
  capacity: number;
  notes: string | null;
  status: EventRow["status"];
  taken: number;
  organizer_name: string;
  holder_name: string | null;
  yape_phone: string | null;
  plin_phone: string | null;
  has_qr: boolean;
}

/** Datos públicos del evento: sin correos, documentos ni comprobantes. */
export async function getPublicEvent(slug: string): Promise<PublicEvent | null> {
  if (!/^[a-z0-9-]{3,90}$/.test(slug)) return null;
  return queryOne<PublicEvent>(
    `SELECT e.id, e.organizer_id, e.slug, e.name, e.venue, e.address, e.district, e.starts_at, e.ends_at,
            e.price_cents, e.capacity, e.notes, e.status,
            COALESCE((SELECT SUM(spots) FROM registrations r WHERE r.event_id = e.id AND r.status IN ('PENDING','APPROVED')),0)::int AS taken,
            o.name AS organizer_name, o.holder_name, o.yape_phone, o.plin_phone, (o.qr_image IS NOT NULL) AS has_qr
       FROM events e JOIN organizers o ON o.id = e.organizer_id
      WHERE e.slug = $1`,
    [slug],
  );
}

export function isOpenForPayments(event: Pick<EventRow, "status" | "starts_at">, now = new Date()) {
  return event.status === "OPEN" && event.starts_at > now;
}
