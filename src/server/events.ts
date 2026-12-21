import "server-only";
import { query, queryOne, transaction, type Client } from "./db";
import { AppError, invalidState, notFound } from "./errors";
import { eventSlug } from "./ids";
import { assertUuid, parse } from "./validate";
import { requirePass, refundPass } from "./plans";
import type { Organizer } from "./session";
import { eventSchema, eventStatusSchema, publicFiltersSchema, reservedSpots } from "@/lib/validators";
import { addDays, limaDateTime, parseMoneyToCents, toLimaParts, toTimes } from "@/lib/format";

export interface EventRow {
  id: string;
  organizer_id: string;
  slug: string;
  name: string;
  venue: string;
  address: string | null;
  district: string | null;
  maps_url: string | null;
  field_label: string | null;
  court_label: string | null;
  modality: string | null;
  /** Tamaño de la foto (sirve de versión para el caché) o null si no hay. */
  photo_v: number | null;
  starts_at: Date;
  ends_at: Date;
  price_cents: number;
  capacity: number;
  notes: string | null;
  has_drone: boolean;
  has_photos: boolean;
  /** Cupos tomados por los equipos que pagaron completo por fuera. */
  reserved_spots: number;
  status: "OPEN" | "CLOSED" | "CANCELED";
  created_at: Date;
}

export interface EventTeam {
  position: number;
  name: string | null;
  full_paid: boolean;
}

export interface EventWithStats extends EventRow {
  taken: number; // cupos pagados (en validación + aprobados)
  approved_cents: number;
  pending_count: number;
}

// Nunca "e.*": la foto (bytea) solo se lee en su propia ruta.
const COLUMNS = `e.id, e.organizer_id, e.slug, e.name, e.venue, e.address, e.district, e.maps_url, e.field_label,
  e.court_label, e.modality, octet_length(e.photo) AS photo_v, e.starts_at, e.ends_at, e.price_cents, e.capacity,
  e.notes, e.has_drone, e.has_photos, e.reserved_spots, e.status, e.created_at`;

const STATS = `
  COALESCE(SUM(r.spots) FILTER (WHERE r.status IN ('PENDING','APPROVED')), 0)::int AS taken,
  COALESCE(SUM(r.amount_cents) FILTER (WHERE r.status = 'APPROVED'), 0)::int AS approved_cents,
  COUNT(r.id) FILTER (WHERE r.status = 'PENDING')::int AS pending_count`;

function assertCanCreate(organizer: Organizer) {
  if (!organizer.yape_phone && !organizer.plin_phone) {
    throw new AppError("INVALID_STATE", "Primero registra tu número de Yape o Plin en «Cobros», para que los participantes puedan pagarte.");
  }
}

/** copyPhotoFrom: al reutilizar un evento propio, copia su foto dentro de la BD (sin volver a subirla). */
export async function createEvent(organizer: Organizer, input: unknown, copyPhotoFrom?: unknown) {
  assertCanCreate(organizer);
  const data = parse(eventSchema, input);
  const { startsAt, endsAt } = toTimes(data.date, data.startTime, data.endTime);
  if (startsAt <= new Date()) throw new AppError("VALIDATION_ERROR", "La fecha y hora deben ser futuras.", { date: "Elige una fecha futura" });
  const source = typeof copyPhotoFrom === "string" ? copyPhotoFrom : null;
  if (source) assertUuid(source, "El evento de origen");
  return transaction(async (client) => {
    const usedCredit = await requirePass(client, organizer, "EVENT");
    const { rows } = await client.query<EventRow>(
    `INSERT INTO events AS e (organizer_id, slug, name, venue, address, district, starts_at, ends_at, price_cents, capacity, notes,
                              maps_url, field_label, court_label, modality, used_credit, has_drone, has_photos, reserved_spots, photo, photo_mime)
     SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$17,$18,$19,$20, src.photo, src.photo_mime
       FROM (SELECT 1) one LEFT JOIN events src ON src.id = $16::uuid AND src.organizer_id = $1
     RETURNING ${COLUMNS}`,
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
      data.mapsUrl,
      data.fieldLabel,
      data.courtLabel,
      data.modality,
      source,
      usedCredit,
      data.hasDrone,
      data.hasPhotos,
      reservedSpots(data.capacity, data.teams),
    ],
    );
    await saveTeams(client, rows[0]!.id, data.teams);
    return rows[0]!;
  });
}

async function saveTeams(client: Client, eventId: string, teams: { name: string | null; fullPaid: boolean }[]) {
  await client.query(`DELETE FROM event_teams WHERE event_id = $1`, [eventId]);
  await client.query(
    `INSERT INTO event_teams (event_id, position, name, full_paid)
     SELECT $1, t.ord, t.name, t.paid FROM unnest($2::text[], $3::boolean[]) WITH ORDINALITY AS t(name, paid, ord)`,
    [eventId, teams.map((t) => t.name), teams.map((t) => t.fullPaid)],
  );
}

/** Equipos del evento en orden. Los eventos creados antes de esta opción no tienen: se muestran 2 sin nombre. */
export async function listEventTeams(eventId: string): Promise<EventTeam[]> {
  const rows = await query<EventTeam>(`SELECT position, name, full_paid FROM event_teams WHERE event_id = $1 ORDER BY position`, [eventId]);
  return rows.length ? rows : [1, 2].map((position) => ({ position, name: null, full_paid: false }));
}

export async function updateEvent(organizer: Organizer, eventId: string, input: unknown) {
  const event = await getOwnedEvent(organizer.id, eventId);
  if (event.ends_at <= new Date()) throw invalidState("El evento ya terminó. Usa «Reutilizar» para crear uno nuevo.");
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
    const reserved = reservedSpots(data.capacity, data.teams);
    if (data.capacity < taken + reserved) {
      throw new AppError(
        "VALIDATION_ERROR",
        reserved
          ? `Ya hay ${taken} cupos pagados y ${reserved} reservados para los equipos completos: necesitas al menos ${taken + reserved} cupos.`
          : `Ya hay ${taken} cupos pagados; no puedes bajar de ese número.`,
        { capacity: `Mínimo ${taken + reserved}` },
      );
    }
    if (paid > 0 && priceCents !== event.price_cents) {
      throw new AppError("VALIDATION_ERROR", "El evento ya tiene pagos: no se puede cambiar el precio.", { price: "No se puede cambiar" });
    }
    const updated = await client.query<EventRow>(
      `UPDATE events AS e SET name=$2, venue=$3, address=$4, district=$5, starts_at=$6, ends_at=$7, price_cents=$8, capacity=$9,
              notes=$10, maps_url=$11, field_label=$12, court_label=$13, modality=$14,
              has_drone=$15, has_photos=$16, reserved_spots=$17
        WHERE e.id = $1 RETURNING ${COLUMNS}`,
      [
        eventId, data.name, data.venue, data.address, data.district, startsAt, endsAt, priceCents, data.capacity, data.notes,
        data.mapsUrl, data.fieldLabel, data.courtLabel, data.modality, data.hasDrone, data.hasPhotos, reserved,
      ],
    );
    await saveTeams(client, eventId, data.teams);
    return updated.rows[0]!;
  });
}

export async function changeEventStatus(organizer: Organizer, eventId: string, input: unknown) {
  const { action } = parse(eventStatusSchema, input);
  const event = await getOwnedEvent(organizer.id, eventId);
  const next = { close: "CLOSED", reopen: "OPEN", cancel: "CANCELED" }[action];
  if (event.status === "CANCELED") throw invalidState("El evento está cancelado.");
  if (action === "reopen" && event.starts_at <= new Date()) throw invalidState("El evento ya empezó; no se puede reabrir.");
  return (await queryOne<EventRow>(`UPDATE events AS e SET status = $2 WHERE e.id = $1 RETURNING ${COLUMNS}`, [eventId, next]))!;
}

/** Elimina un evento sin pagos. Con pagos solo se puede cancelar, para no perder el registro del dinero. */
export async function deleteEvent(organizerId: string, eventId: string) {
  await getOwnedEvent(organizerId, eventId);
  await transaction(async (client) => {
    await client.query(`SELECT id FROM events WHERE id = $1 FOR UPDATE`, [eventId]);
    const paid = await client.query(`SELECT 1 FROM registrations WHERE event_id = $1 LIMIT 1`, [eventId]);
    if (paid.rowCount) throw invalidState("Este evento ya tiene pagos: no se puede eliminar, solo cancelar.");
    const { rows } = await client.query<{ refund: boolean }>(`DELETE FROM events WHERE id = $1 RETURNING used_credit AND starts_at > now() AS refund`, [eventId]);
    if (rows[0]?.refund) await refundPass(client, organizerId, "EVENT");
  });
}

export async function setEventPhoto(organizerId: string, eventId: string, image: { buffer: Buffer; mime: string } | null) {
  await getOwnedEvent(organizerId, eventId);
  await query(`UPDATE events SET photo = $2, photo_mime = $3 WHERE id = $1`, [eventId, image?.buffer ?? null, image?.mime ?? null]);
}

export async function getEventPhoto(eventId: string) {
  assertUuid(eventId, "La foto");
  const row = await queryOne<{ photo: Buffer; photo_mime: string }>(
    `SELECT photo, photo_mime FROM events WHERE id = $1 AND photo IS NOT NULL`,
    [eventId],
  );
  if (!row) throw notFound("La foto");
  return row;
}

export async function getOwnedEvent(organizerId: string, eventId: string): Promise<EventRow> {
  assertUuid(eventId, "El evento");
  const event = await queryOne<EventRow>(`SELECT ${COLUMNS} FROM events e WHERE e.id = $1 AND e.organizer_id = $2`, [eventId, organizerId]);
  if (!event) throw notFound("El evento");
  return event;
}

export async function getOwnedEventWithStats(organizerId: string, eventId: string): Promise<EventWithStats> {
  assertUuid(eventId, "El evento");
  const event = await queryOne<EventWithStats>(
    `SELECT ${COLUMNS}, ${STATS} FROM events e LEFT JOIN registrations r ON r.event_id = e.id
      WHERE e.id = $1 AND e.organizer_id = $2 GROUP BY e.id`,
    [eventId, organizerId],
  );
  if (!event) throw notFound("El evento");
  return event;
}

/** Eventos de la organizadora: próximos primero; los pasados al final (máx. 30 para no cargar de más). */
export async function listEvents(organizerId: string) {
  const rows = await query<EventWithStats>(
    `SELECT ${COLUMNS}, ${STATS} FROM events e LEFT JOIN registrations r ON r.event_id = e.id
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
  maps_url: string | null;
  field_label: string | null;
  court_label: string | null;
  modality: string | null;
  /** Tamaño de la foto (sirve de versión para el caché) o null si no hay. */
  photo_v: number | null;
  starts_at: Date;
  ends_at: Date;
  price_cents: number;
  capacity: number;
  notes: string | null;
  has_drone: boolean;
  has_photos: boolean;
  reserved_spots: number;
  status: EventRow["status"];
  taken: number;
  organizer_name: string;
  holder_name: string | null;
  yape_phone: string | null;
  plin_phone: string | null;
  qr_v: number | null;
}

/** Datos públicos del evento: sin correos, documentos ni comprobantes. */
export async function getPublicEvent(slug: string): Promise<PublicEvent | null> {
  if (!/^[a-z0-9-]{3,90}$/.test(slug)) return null;
  return queryOne<PublicEvent>(
    `SELECT e.id, e.organizer_id, e.slug, e.name, e.venue, e.address, e.district, e.maps_url,
            e.field_label, e.court_label, e.modality, octet_length(e.photo) AS photo_v, e.starts_at, e.ends_at,
            e.price_cents, e.capacity, e.notes, e.has_drone, e.has_photos, e.reserved_spots, e.status,
            COALESCE((SELECT SUM(spots) FROM registrations r WHERE r.event_id = e.id AND r.status IN ('PENDING','APPROVED')),0)::int AS taken,
            o.name AS organizer_name, o.holder_name, o.yape_phone, o.plin_phone, octet_length(o.qr_image) AS qr_v
       FROM events e JOIN organizers o ON o.id = e.organizer_id
      WHERE e.slug = $1`,
    [slug],
  );
}

export function isOpenForPayments(event: Pick<EventRow, "status" | "starts_at">, now = new Date()) {
  return event.status === "OPEN" && event.starts_at > now;
}

export interface ListedEvent {
  id: string;
  slug: string;
  name: string;
  venue: string;
  district: string | null;
  modality: string | null;
  starts_at: Date;
  ends_at: Date;
  price_cents: number;
  available: number;
  organizer_name: string;
}

function whenRange(when: "today" | "week" | "weekend" | undefined, now: Date): [Date | null, Date | null] {
  if (!when) return [null, null];
  const today = toLimaParts(now).date;
  const day = (offset: number) => limaDateTime(addDays(today, offset), "00:00");
  if (when === "today") return [day(0), day(1)];
  if (when === "week") return [day(0), day(7)];
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = domingo
  const saturday = weekday === 0 ? -1 : 6 - weekday;
  return [day(saturday), day(saturday + 2)];
}

const LISTED = `e.status = 'OPEN' AND e.starts_at > now() AND (o.yape_phone IS NOT NULL OR o.plin_phone IS NOT NULL)`;

/** Explorador público: eventos abiertos y futuros de todos los organizadores. */
export async function listPublicEvents(rawFilters: unknown, now = new Date()) {
  const filters = publicFiltersSchema.parse(rawFilters);
  const [from, to] = whenRange(filters.when, now);
  const like = filters.q ? `%${filters.q.replace(/[\\%_]/g, "\\$&")}%` : null;
  const [events, districts] = await Promise.all([
    query<ListedEvent>(
      `SELECT e.id, e.slug, e.name, e.venue, e.district, e.modality, e.starts_at, e.ends_at, e.price_cents, o.name AS organizer_name,
              GREATEST(e.capacity - e.reserved_spots - COALESCE((SELECT SUM(r.spots) FROM registrations r
                 WHERE r.event_id = e.id AND r.status IN ('PENDING','APPROVED')), 0), 0)::int AS available
         FROM events e JOIN organizers o ON o.id = e.organizer_id
        WHERE ${LISTED}
          AND ($1::text IS NULL OR e.name ILIKE $1 OR e.venue ILIKE $1 OR e.district ILIKE $1)
          AND ($2::text IS NULL OR lower(e.district) = lower($2))
          AND ($3::timestamptz IS NULL OR e.starts_at >= $3)
          AND ($4::timestamptz IS NULL OR e.starts_at < $4)
          AND ($5::int IS NULL OR e.price_cents <= $5)
        ORDER BY e.starts_at LIMIT 60`,
      [like, filters.district || null, from, to, filters.maxPrice ? filters.maxPrice * 100 : null],
    ),
    query<{ district: string }>(
      `SELECT min(e.district) AS district FROM events e JOIN organizers o ON o.id = e.organizer_id
        WHERE ${LISTED} AND e.district IS NOT NULL GROUP BY lower(e.district) ORDER BY 1 LIMIT 60`,
    ),
  ]);
  return { events, districts: districts.map((d) => d.district) };
}
