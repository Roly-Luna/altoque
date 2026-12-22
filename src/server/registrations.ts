import "server-only";
import { isUniqueViolation, query, queryOne, transaction, type Client } from "./db";
import { AppError, invalidState, notFound } from "./errors";
import { randomCode } from "./ids";
import { assertUuid, parse } from "./validate";
import { env } from "./env";
import { checkoutSchema, lineupSchema, manualPlayersSchema, registrationUpdateSchema, reviewSchema } from "@/lib/validators";
import { formatMoney, guestNames } from "@/lib/format";
import { operationKey } from "@/lib/receipt-parse";

// Pago de un participante SIN cuenta. No hay reservas: el cupo existe solo cuando se envía
// el pago (captura + número de operación). La organizadora lo aprueba o rechaza; si lo
// rechaza, el cupo vuelve a quedar libre.

export interface RegistrationRow {
  id: string;
  event_id: string;
  code: string;
  payer_name: string;
  spots: number;
  guest_names: string[];
  amount_cents: number;
  /** MANUAL: lo agregó quien organiza (le pagó directo). */
  method: "YAPE" | "PLIN" | "MANUAL";
  operation_number: string | null;
  /** UNPAID: anotado a mano y todavía no paga; no ocupa cupo. */
  status: "PENDING" | "APPROVED" | "REJECTED" | "UNPAID";
  reject_reason: string | null;
  /** Equipo de cada jugador del pago (0 = sin equipo), en el mismo orden que keepers. */
  team_slots: number[];
  /** Arqueros: 0 = quien pagó, 1.. = sus invitados. */
  keepers: number[];
  has_receipt: boolean;
  /** Correo opcional del jugador para avisarle: solo lo ve quien organiza. */
  email: string | null;
  /** Fecha y hora del pago según la captura, si se pudo leer. */
  paid_at: Date | null;
  /** El pago es de un día anterior al envío de la captura: posible captura antigua o falsa. */
  old_receipt: boolean;
  /** Además, el pago es de un día anterior a la creación del versus. */
  paid_before_event: boolean;
  created_at: Date;
  reviewed_at: Date | null;
}

/** Nombre comparable: sin tildes, mayúsculas ni espacios de más. */
const personKey = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** paidAt: fecha del pago leída de la captura por la IA (firmada); nunca viene del navegador. */
export async function submitPayment(slug: string, input: unknown, receipt: { buffer: Buffer; mime: string }, paidAt: Date | null = null) {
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
        reserved_spots: number;
        yape_phone: string | null;
        plin_phone: string | null;
      }>(
        `SELECT e.id, e.organizer_id, e.status, e.starts_at, e.price_cents, e.capacity, e.reserved_spots, o.yape_phone, o.plin_phone
           FROM events e JOIN organizers o ON o.id = e.organizer_id
          WHERE e.slug = $1 FOR UPDATE OF e`,
        [slug],
      );
      const event = rows[0];
      if (!event) throw notFound("El versus");
      if (event.status !== "OPEN" || event.starts_at <= new Date()) throw invalidState("Este versus ya no recibe pagos.");
      if ((data.method === "YAPE" && !event.yape_phone) || (data.method === "PLIN" && !event.plin_phone)) {
        throw new AppError("VALIDATION_ERROR", "Quien organiza no recibe pagos por ese medio.", { method: "Medio no disponible" });
      }
      const taken = await client.query<{ taken: number }>(
        `SELECT COALESCE(SUM(spots),0)::int AS taken FROM registrations WHERE event_id = $1 AND status IN ('PENDING','APPROVED')`,
        [event.id],
      );
      const free = event.capacity - event.reserved_spots - taken.rows[0]!.taken;
      if (free <= 0) throw new AppError("EVENT_FULL", "Ya no quedan cupos para este versus.");
      if (data.spots > free) {
        throw new AppError("EVENT_FULL", `Solo quedan ${free} cupo(s). Reduce la cantidad.`, { spots: `Máximo ${free}` });
      }
      // El mismo comprobante no puede usarse dos veces con quien organiza, aunque cambie el medio o los ceros iniciales.
      const reused = await client.query(
        `SELECT 1 FROM registrations WHERE organizer_id = $1 AND ltrim(upper(operation_number), '0') = $2 LIMIT 1`,
        [event.organizer_id, operationKey(data.operationNumber)],
      );
      if (reused.rowCount) {
        throw new AppError("CONFLICT", "Esta captura ya se usó en otro pago. Si pagaste de nuevo, sube la captura del pago nuevo.", { operationNumber: "Ya registrado" });
      }
      // Mismo nombre que alguien ya inscrito: puede ser un amigo o un pago repetido por error. Se pregunta antes.
      if (!data.sameNameOk) {
        const { rows: names } = await client.query<{ name: string }>(
          `SELECT unnest(array_prepend(payer_name, guest_names)) AS name FROM registrations WHERE event_id = $1 AND status IN ('PENDING','APPROVED')`,
          [event.id],
        );
        const taken = new Set(names.map((n) => personKey(n.name)));
        // Solo nombres escritos por la persona: «Invitado 1» se repite en muchos pagos y no cuenta.
        const typed = [data.fullName, ...data.guests.slice(0, data.spots - 1)].filter((n) => n.trim() && !/^invitado \d+$/i.test(n.trim()));
        const repeated = typed.find((n) => taken.has(personKey(n)));
        if (repeated) {
          throw new AppError("DUPLICATE_NAME", `Ya hay alguien inscrito como «${repeated}» en este partido.`, { fullName: "Nombre repetido" });
        }
      }
      const total = event.price_cents * data.spots;
      if (data.receiptAmountCents !== total) {
        throw new AppError("VALIDATION_ERROR", `Tu captura muestra ${formatMoney(data.receiptAmountCents)}, pero el total es ${formatMoney(total)}.`, {
          receiptAmountCents: "El monto no coincide",
        });
      }
      const inserted = await client.query<{ code: string }>(
        `INSERT INTO registrations
           (event_id, organizer_id, code, payer_name, spots, guest_names, amount_cents,
            method, operation_number, receipt, receipt_mime, email, paid_at, keepers, terms_accepted_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14, now())
         RETURNING code`,
        [
          event.id,
          event.organizer_id,
          randomCode(10),
          data.fullName,
          data.spots,
          guests,
          total,
          data.method,
          data.operationNumber,
          receipt.buffer,
          receipt.mime,
          data.email,
          paidAt,
          data.keepers.filter((k) => k < data.spots),
        ],
      );
      // Si estaba anotado como «falta pagar», ese pago lo reemplaza: no sale dos veces en la lista.
      const { rows: unpaid } = await client.query<{ id: string; payer_name: string }>(`SELECT id, payer_name FROM registrations WHERE event_id = $1 AND status = 'UNPAID'`, [event.id]);
      const arrived = new Set([data.fullName, ...guests].map(personKey));
      const replaced = unpaid.filter((u) => arrived.has(personKey(u.payer_name))).map((u) => u.id);
      if (replaced.length) await client.query(`DELETE FROM registrations WHERE id = ANY($1::uuid[])`, [replaced]);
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
    spots: number;
    guest_names: string[];
    amount_cents: number;
    method: string;
    operation_number: string | null;
    status: RegistrationRow["status"];
    reject_reason: string | null;
    keepers: number[];
    created_at: Date;
    event_id: string;
    event_name: string;
    event_slug: string;
    venue: string;
    field_label: string | null;
    court_label: string | null;
    starts_at: Date;
    ends_at: Date;
  }>(
    `SELECT r.code, r.payer_name, r.spots, r.guest_names, r.amount_cents,
            r.method, r.operation_number, r.status, r.reject_reason, r.keepers, r.created_at,
            e.id AS event_id, e.name AS event_name, e.slug AS event_slug, e.venue, e.field_label, e.court_label, e.starts_at, e.ends_at
       FROM registrations r JOIN events e ON e.id = r.event_id
      WHERE r.code = $1 AND r.status <> 'UNPAID'`,
    [code],
  );
}

export async function listRegistrations(organizerId: string, eventId: string) {
  assertUuid(eventId, "El versus");
  return query<RegistrationRow>(
    `SELECT r.id, r.event_id, r.code, r.payer_name, r.spots, r.guest_names, r.amount_cents, r.method,
            r.operation_number, r.status, r.reject_reason, r.keepers, r.team_slots, r.receipt IS NOT NULL AS has_receipt, r.email, r.paid_at,
            -- Días de calendario en Lima. Las 3 horas evitan avisar de quien paga casi a medianoche y la envía enseguida.
            COALESCE((r.paid_at AT TIME ZONE 'America/Lima')::date < (r.created_at AT TIME ZONE 'America/Lima')::date
                     AND r.paid_at < r.created_at - interval '3 hours', false) AS old_receipt,
            COALESCE((r.paid_at AT TIME ZONE 'America/Lima')::date < (e.created_at AT TIME ZONE 'America/Lima')::date, false) AS paid_before_event,
            r.created_at, r.reviewed_at
       FROM registrations r JOIN events e ON e.id = r.event_id
      WHERE r.event_id = $1 AND r.organizer_id = $2
      ORDER BY (r.status = 'UNPAID'), (r.status = 'PENDING') DESC, r.created_at ASC`,
    [eventId, organizerId],
  );
}

export interface RosterRow {
  payer_name: string;
  guest_names: string[];
  spots: number;
  status: string;
  keepers: number[];
  team_slots: number[];
}

/** Quiénes van (pagos no rechazados en orden de pago; al final, quienes faltan pagar). Sin correos, montos ni capturas: se puede mostrar en público. */
export async function eventRoster(eventId: string) {
  return query<RosterRow>(
    `SELECT payer_name, guest_names, spots, status, keepers, team_slots FROM registrations
      WHERE event_id = $1 AND status <> 'REJECTED' ORDER BY (status = 'UNPAID'), created_at, id`,
    [eventId],
  );
}

/** Bloquea el versus propio y dice cuántos cupos quedan: nadie toma el mismo cupo a la vez. */
async function lockSpots(client: Client, organizerId: string, eventId: string) {
  const { rows } = await client.query<{ price_cents: number; status: string; ends_at: Date; free: number }>(
    `SELECT price_cents, status, ends_at, capacity - reserved_spots AS free FROM events WHERE id = $1 AND organizer_id = $2 FOR UPDATE`,
    [eventId, organizerId],
  );
  const event = rows[0];
  if (!event) throw notFound("El versus");
  if (event.status === "CANCELED") throw invalidState("El versus está cancelado.");
  const taken = await client.query<{ taken: number }>(
    `SELECT COALESCE(SUM(spots),0)::int AS taken FROM registrations WHERE event_id = $1 AND status IN ('PENDING','APPROVED')`,
    [eventId],
  );
  return { ...event, free: event.free - taken.rows[0]!.taken };
}

/** Máximo de anotados sin pagar: es una lista de espera, no cupos. */
const MAX_UNPAID = 40;

/** Jugadores que quien organiza agrega a mano: le pagaron directo (efectivo, por fuera) o todavía no pagan. */
export async function addManualPlayers(organizerId: string, eventId: string, input: unknown) {
  assertUuid(eventId, "El versus");
  const { players, paid } = parse(manualPlayersSchema, input);
  return transaction(async (client) => {
    const event = await lockSpots(client, organizerId, eventId);
    const { free } = event;
    if (event.ends_at <= new Date()) throw invalidState("El versus ya terminó.");
    if (!paid) {
      const { rows } = await client.query<{ n: number }>(`SELECT count(*)::int AS n FROM registrations WHERE event_id = $1 AND status = 'UNPAID'`, [eventId]);
      if (rows[0]!.n + players.length > MAX_UNPAID) throw invalidState(`Máximo ${MAX_UNPAID} jugadores sin pagar.`);
    } else if (players.length > free) {
      throw new AppError("EVENT_FULL", free > 0 ? `Solo quedan ${free} cupo(s). Sube los cupos del versus para agregar más.` : "No quedan cupos. Sube los cupos del versus para agregar más.");
    }
    for (const player of players) {
      await client.query(
        // clock_timestamp(): cada jugador con su propia hora, para que la lista respete el orden en que se escribieron.
        `INSERT INTO registrations (event_id, organizer_id, code, payer_name, spots, amount_cents, method, status, keepers, reviewed_at, created_at)
         VALUES ($1, $2, $3, $4, 1, $5, 'MANUAL', $7::text, $6, CASE WHEN $7::text = 'UNPAID' THEN NULL ELSE now() END, clock_timestamp())`,
        [eventId, organizerId, randomCode(10), player.name, event.price_cents, player.keeper ? [0] : [], paid ? "APPROVED" : "UNPAID"],
      );
    }
    return { added: players.length };
  });
}

/** Quita un jugador agregado a mano. Los pagos con captura no se borran: se rechazan. */
export async function removeManualPlayer(organizerId: string, registrationId: string) {
  assertUuid(registrationId, "El jugador");
  const row = await queryOne<{ method: string }>(`SELECT method FROM registrations WHERE id = $1 AND organizer_id = $2`, [registrationId, organizerId]);
  if (!row) throw notFound("El jugador");
  if (row.method !== "MANUAL") throw invalidState("Este jugador pagó con captura: si no corresponde, rechaza su pago.");
  await query(`DELETE FROM registrations WHERE id = $1 AND organizer_id = $2 AND method = 'MANUAL'`, [registrationId, organizerId]);
}

/** Quien faltaba pagar ya pagó: pasa a tener cupo, si queda alguno. */
async function markPaid(organizerId: string, registrationId: string) {
  return transaction(async (client) => {
    const { rows } = await client.query<{ event_id: string }>(`SELECT event_id FROM registrations WHERE id = $1 AND organizer_id = $2`, [registrationId, organizerId]);
    if (!rows[0]) throw notFound("El jugador");
    const { free, price_cents } = await lockSpots(client, organizerId, rows[0].event_id);
    if (free < 1) throw new AppError("EVENT_FULL", "Ya no quedan cupos. Sube los cupos del versus para confirmarlo.");
    const updated = await client.query(
      `UPDATE registrations SET status = 'APPROVED', amount_cents = $2::int * spots, reviewed_at = now() WHERE id = $1 AND status = 'UNPAID'`,
      [registrationId, price_cents],
    );
    if (!updated.rowCount) throw invalidState("Este jugador ya estaba confirmado.");
    return { paid: true };
  });
}

/** Guarda en qué equipo juega cada uno. Solo toca pagos de este versus. */
export async function saveLineup(organizerId: string, eventId: string, input: unknown) {
  assertUuid(eventId, "El versus");
  const { lineup } = parse(lineupSchema, input);
  await transaction(async (client) => {
    await lockSpots(client, organizerId, eventId);
    for (const { id, teams } of lineup) {
      await client.query(`UPDATE registrations SET team_slots = $3::smallint[] WHERE id = $1 AND event_id = $2 AND cardinality($3::smallint[]) <= spots`, [id, eventId, teams]);
    }
  });
}

/** Cambios de quien organiza en un jugador: «ya pagó» o quiénes juegan de arquero. */
export async function updateRegistration(organizerId: string, registrationId: string, input: unknown) {
  assertUuid(registrationId, "El pago");
  const data = parse(registrationUpdateSchema, input);
  if ("paid" in data) return markPaid(organizerId, registrationId);
  const { keepers } = data;
  const row = await queryOne<{ keepers: number[] }>(
    `UPDATE registrations SET keepers = ARRAY(SELECT k FROM unnest($3::smallint[]) k WHERE k < spots)
      WHERE id = $1 AND organizer_id = $2 RETURNING keepers`,
    [registrationId, organizerId, keepers],
  );
  if (!row) throw notFound("El pago");
  return row;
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
