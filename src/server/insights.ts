import "server-only";
import { z } from "zod";
import { query, queryOne } from "./db";
import { env } from "./env";
import { notFound } from "./errors";
import { assertUuid, parse } from "./validate";
import { addDays, limaDateTime, mapsLink } from "@/lib/format";
import { change, insightRange, toCsv, type Days, type FunnelStep } from "@/lib/insights";
import { venueUses, type VenueRow } from "@/lib/venues";
import { ACTIONS, DEVICES, PAGES, SOURCES, THEMES } from "@/lib/metrics";

// Métricas para la cuenta dueña (/admin/metricas). El dinero, las cuentas y los jugadores salen de las tablas del
// negocio; las visitas y el uso, de metric_counts y metric_visits. Todo por día de Lima. Nada se guarda aquí.

const LIMA = `AT TIME ZONE 'America/Lima'`;
const startOf = (day: string) => limaDateTime(day, "00:00");

export interface DayRow {
  day: string;
  visitors: number;
  accounts: number;
  events: number;
  tournaments: number;
  players: number;
  moved_cents: number;
  plan_cents: number;
}
type DayKey = Exclude<keyof DayRow, "day">;
const DAY_KEYS: DayKey[] = ["visitors", "accounts", "events", "tournaments", "players", "moved_cents", "plan_cents"];

export interface Metric {
  value: number;
  before: number;
  /** % contra el periodo anterior, o null si no hay con qué comparar. */
  change: number | null;
}

/** Un renglón por día, con ceros. Visitantes: la fuente se cuenta una vez al día por visitante y no se borra a los 90 días. */
function dailyRows(from: string, today: string) {
  return query<DayRow>(
    `WITH visits AS (SELECT day, count(*) AS n FROM metric_visits WHERE day BETWEEN $1::date AND $2::date GROUP BY day),
          sources AS (SELECT day, sum(count) AS n FROM metric_counts WHERE name = 'source' AND day BETWEEN $1::date AND $2::date GROUP BY day),
          o AS (SELECT (created_at ${LIMA})::date AS day, count(*) AS n FROM organizers WHERE created_at >= $3 AND created_at < $4 GROUP BY 1),
          e AS (SELECT (created_at ${LIMA})::date AS day, count(*) AS n FROM events WHERE created_at >= $3 AND created_at < $4 GROUP BY 1),
          t AS (SELECT (created_at ${LIMA})::date AS day, count(*) AS n FROM tournaments WHERE created_at >= $3 AND created_at < $4 GROUP BY 1),
          r AS (SELECT (created_at ${LIMA})::date AS day, sum(spots) AS n, sum(amount_cents) AS cents FROM registrations
                 WHERE status = 'APPROVED' AND created_at >= $3 AND created_at < $4 GROUP BY 1),
          p AS (SELECT (reviewed_at ${LIMA})::date AS day, sum(amount_cents) AS cents FROM subscription_payments
                 WHERE status = 'APPROVED' AND reviewed_at >= $3 AND reviewed_at < $4 GROUP BY 1)
     SELECT d.day::text AS day, GREATEST(COALESCE(visits.n, 0), COALESCE(sources.n, 0))::int AS visitors, COALESCE(o.n, 0)::int AS accounts,
            COALESCE(e.n, 0)::int AS events, COALESCE(t.n, 0)::int AS tournaments, COALESCE(r.n, 0)::int AS players,
            COALESCE(r.cents, 0) AS moved_cents, COALESCE(p.cents, 0) AS plan_cents
       FROM (SELECT g::date AS day FROM generate_series($1::timestamp, $2::timestamp, interval '1 day') g) d
       LEFT JOIN visits USING (day) LEFT JOIN sources USING (day) LEFT JOIN o USING (day) LEFT JOIN e USING (day)
       LEFT JOIN t USING (day) LEFT JOIN r USING (day) LEFT JOIN p USING (day)
      ORDER BY d.day`,
    [from, today, startOf(from), startOf(addDays(today, 1))],
  );
}

export interface TopEvent {
  slug: string;
  name: string;
  venue: string;
  district: string | null;
  starts_at: Date;
  organizer: string;
  players: number;
  /** % de cupos ocupados, contando los equipos que pagaron completo. */
  filled: number;
}

export interface TopTournament {
  slug: string;
  name: string;
  venue: string;
  district: string | null;
  starts_at: Date;
  organizer: string;
  teams: number;
}

export interface Leaving {
  name: string;
  email: string;
  last_day: string;
  created: number;
}

export interface CohortRow {
  /** Lunes de la semana en que crearon su cuenta. */
  week: string;
  size: number;
  /** Semanas 1 a 5 después: cuántos volvieron. null si esa semana no llegó o aún no se medía. */
  back: (number | null)[];
  /** Posición de la semana en curso (todavía puede subir), o null. */
  current: number | null;
}

export interface Share {
  key: string;
  label: string;
  count: number;
}

const COHORT_WEEKS = 6;
const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));

export async function insights(days: Days, now = new Date()) {
  const range = insightRange(days, now);
  const { from, to, today, previousFrom } = range;
  const bounds = [startOf(from), startOf(to)];
  const firstCohort = addDays(mondayOf(today), -7 * (COHORT_WEEKS - 1));
  // Los embudos solo cuentan desde que se miden las visitas: si no, habría más cuentas que visitas.
  const funnelFrom = `GREATEST($1::timestamptz, (SELECT min(day)::timestamp ${LIMA} FROM metric_counts WHERE day < ($2::timestamptz ${LIMA})::date))`;

  const [daily, usage, organizerFunnel, payments, topEvents, topTournaments, venueRows, repeated, active, topOrganizers, leaving, cohorts, images, database] = await Promise.all([
    dailyRows(previousFrom, today),
    query<{ name: string; dim: string; count: number; total: number; since: string }>(
      `SELECT name, dim, sum(count) AS count, sum(total) AS total, (SELECT min(day)::text FROM metric_counts) AS since
         FROM metric_counts WHERE day BETWEEN $1::date AND $2::date GROUP BY name, dim ORDER BY 3 DESC, dim`,
      [from, today],
    ),
    // Cada paso exige los anteriores: nunca sale más gente en un paso que en el de antes.
    queryOne<{ accounts: number; created: number; charged: number; paid: number; trial: number }>(
      `WITH c AS (
         SELECT o.trial_ends_at > $3 AS on_trial,
                EXISTS (SELECT 1 FROM events e WHERE e.organizer_id = o.id)
                  OR EXISTS (SELECT 1 FROM deleted_items d WHERE d.organizer_id = o.id AND d.kind = 'EVENT') AS created,
                EXISTS (SELECT 1 FROM registrations r WHERE r.organizer_id = o.id AND r.status = 'APPROVED') AS charged,
                EXISTS (SELECT 1 FROM subscription_payments p WHERE p.organizer_id = o.id AND p.status = 'APPROVED') AS paid
           FROM organizers o WHERE o.created_at >= ${funnelFrom} AND o.created_at < $2)
       SELECT count(*)::int AS accounts, (count(*) FILTER (WHERE created))::int AS created, (count(*) FILTER (WHERE created AND charged))::int AS charged,
              (count(*) FILTER (WHERE created AND charged AND paid))::int AS paid,
              (count(*) FILTER (WHERE created AND charged AND NOT paid AND on_trial))::int AS trial
         FROM c`,
      [...bounds, now],
    ),
    // Solo pagos con captura: los que se agregan a mano no pasan por revisión.
    queryOne<{ sent: number; approved: number; pending: number; reviewed: number; rejected: number; median: number | null }>(
      `SELECT (count(*) FILTER (WHERE created_at >= ${funnelFrom}))::int AS sent,
              (count(*) FILTER (WHERE created_at >= ${funnelFrom} AND status = 'APPROVED'))::int AS approved,
              (count(*) FILTER (WHERE created_at >= ${funnelFrom} AND status = 'PENDING'))::int AS pending,
              (count(*) FILTER (WHERE status IN ('APPROVED', 'REJECTED')))::int AS reviewed,
              (count(*) FILTER (WHERE status = 'REJECTED'))::int AS rejected,
              percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM reviewed_at - created_at)::float8 / 60)
                FILTER (WHERE status = 'APPROVED' AND reviewed_at IS NOT NULL) AS median
         FROM registrations WHERE method <> 'MANUAL' AND created_at >= $1 AND created_at < $2`,
      bounds,
    ),
    query<TopEvent>(
      `SELECT e.slug, e.name, e.venue, e.district, e.starts_at, o.name AS organizer, p.players,
              LEAST(100, round(100.0 * (e.reserved_spots + (SELECT sum(r.spots) FROM registrations r WHERE r.event_id = e.id AND r.status = 'APPROVED')) / e.capacity))::int AS filled
         FROM (SELECT event_id, sum(spots)::int AS players FROM registrations
                WHERE status = 'APPROVED' AND created_at >= $1 AND created_at < $2 GROUP BY event_id) p
         JOIN events e ON e.id = p.event_id AND e.status <> 'CANCELED' JOIN organizers o ON o.id = e.organizer_id
        ORDER BY p.players DESC, filled DESC, e.starts_at DESC LIMIT 10`,
      bounds,
    ),
    query<TopTournament>(
      `SELECT t.slug, t.name, t.venue, t.district, t.starts_at, o.name AS organizer,
              (SELECT count(*) FROM tournament_teams x WHERE x.tournament_id = t.id)::int AS teams
         FROM tournaments t JOIN organizers o ON o.id = t.organizer_id
        WHERE t.created_at >= $1 AND t.created_at < $2 ORDER BY teams DESC, t.starts_at DESC LIMIT 10`,
      bounds,
    ),
    query<VenueRow>(
      `SELECT venue, address, district, maps_url, field_label, court_label,
              (count(*) FILTER (WHERE kind = 'E'))::int AS events, (count(*) FILTER (WHERE kind = 'T'))::int AS tournaments,
              COALESCE(sum(players), 0)::int AS players, max(created_at) AS last_at
         FROM (SELECT 'E' AS kind, e.venue, e.address, e.district, e.maps_url, e.field_label, e.court_label, e.created_at,
                      (SELECT sum(r.spots) FROM registrations r WHERE r.event_id = e.id AND r.status = 'APPROVED') AS players
                 FROM events e WHERE e.created_at >= $1 AND e.created_at < $2 AND e.status <> 'CANCELED'
               UNION ALL
               SELECT 'T', venue, address, district, maps_url, field_label, court_label, created_at, 0
                 FROM tournaments WHERE created_at >= $1 AND created_at < $2) x
        GROUP BY venue, address, district, maps_url, field_label, court_label`,
      bounds,
    ),
    query<{ kind: "district" | "modality" | "price" | "size" | "slot"; district: string | null; modality: string | null; price_cents: number | null; capacity: number | null; dow: number | null; hour: number | null; count: number }>(
      `WITH e AS (
         SELECT initcap(NULLIF(btrim(district), '')) AS district, modality, price_cents, capacity,
                extract(isodow FROM starts_at ${LIMA})::int - 1 AS dow, extract(hour FROM starts_at ${LIMA})::int AS hour
           FROM events WHERE created_at >= $1 AND created_at < $2)
       SELECT CASE WHEN GROUPING(district) = 0 THEN 'district' WHEN GROUPING(modality) = 0 THEN 'modality' WHEN GROUPING(price_cents) = 0 THEN 'price'
                   WHEN GROUPING(capacity) = 0 THEN 'size' ELSE 'slot' END AS kind,
              district, modality, price_cents, capacity, dow, hour, count(*)::int AS count
         FROM e GROUP BY GROUPING SETS ((district), (modality), (price_cents), (capacity), (dow, hour))
        ORDER BY count DESC, district, modality, price_cents, capacity, dow, hour`,
      bounds,
    ),
    queryOne<{ today: number; week: number; month: number; total: number; since: string | null }>(
      `SELECT (count(DISTINCT organizer_id) FILTER (WHERE day = $1::date))::int AS today,
              (count(DISTINCT organizer_id) FILTER (WHERE day > $1::date - 7))::int AS week,
              count(DISTINCT organizer_id)::int AS month,
              (SELECT count(*)::int FROM organizers) AS total,
              (SELECT min(day)::text FROM organizer_activity) AS since
         FROM organizer_activity WHERE day > $1::date - 30 AND day <= $1::date`,
      [today],
    ),
    query<{ name: string; email: string; days: number; created: number; players: number }>(
      `SELECT o.name, o.email, COALESCE(a.n, 0)::int AS days, COALESCE(c.n, 0)::int AS created, COALESCE(r.n, 0)::int AS players
         FROM organizers o
         LEFT JOIN (SELECT organizer_id, count(*) AS n FROM organizer_activity WHERE day >= ($1::timestamptz ${LIMA})::date AND day < ($2::timestamptz ${LIMA})::date GROUP BY 1) a ON a.organizer_id = o.id
         LEFT JOIN (SELECT organizer_id, count(*) AS n FROM (
                      SELECT organizer_id FROM events WHERE created_at >= $1 AND created_at < $2
                      UNION ALL SELECT organizer_id FROM tournaments WHERE created_at >= $1 AND created_at < $2) x GROUP BY 1) c ON c.organizer_id = o.id
         LEFT JOIN (SELECT organizer_id, sum(spots) AS n FROM registrations WHERE status = 'APPROVED' AND created_at >= $1 AND created_at < $2 GROUP BY 1) r ON r.organizer_id = o.id
        WHERE a.n IS NOT NULL OR c.n IS NOT NULL OR r.n IS NOT NULL
        ORDER BY created DESC, players DESC, days DESC, o.name LIMIT 10`,
      bounds,
    ),
    // Última vez: su último día en el panel o, de antes de medirlo, lo último que creó o revisó.
    query<Leaving & { total: number }>(
      `WITH made AS (
         SELECT organizer_id, max(at) AS last_at, sum(n)::int AS created FROM (
           SELECT organizer_id, created_at AS at, 1 AS n FROM events
           UNION ALL SELECT organizer_id, created_at, 1 FROM tournaments
           UNION ALL SELECT organizer_id, deleted_at, 1 FROM deleted_items
           UNION ALL SELECT organizer_id, reviewed_at, 0 FROM registrations WHERE reviewed_at IS NOT NULL) x GROUP BY 1),
       seen AS (SELECT organizer_id, max(day) AS day FROM organizer_activity GROUP BY 1),
       last AS (
         SELECT o.name, o.email, made.created, GREATEST(seen.day, (o.created_at ${LIMA})::date, (made.last_at ${LIMA})::date) AS day
           FROM made JOIN organizers o ON o.id = made.organizer_id LEFT JOIN seen ON seen.organizer_id = o.id
          WHERE made.created > 0 AND o.email <> ALL($2::text[]))
       SELECT name, email, created, day::text AS last_day, count(*) OVER ()::int AS total
         FROM last WHERE day <= $1::date - 14 ORDER BY day DESC, name LIMIT 20`,
      [today, env().OWNER_EMAILS],
    ),
    query<{ week: string; size: number; n: number | null; back: number }>(
      `WITH c AS (SELECT id, date_trunc('week', created_at ${LIMA})::date AS week FROM organizers WHERE created_at >= $1 AND created_at < $2)
       SELECT c.week::text AS week, (SELECT count(*) FROM c s WHERE s.week = c.week)::int AS size,
              (date_trunc('week', a.day::timestamp)::date - c.week) / 7 AS n, count(DISTINCT a.organizer_id)::int AS back
         FROM c LEFT JOIN organizer_activity a ON a.organizer_id = c.id AND a.day < ($2::timestamptz ${LIMA})::date
        GROUP BY c.week, n ORDER BY c.week`,
      [startOf(firstCohort), startOf(to)],
    ),
    // octet_length no lee la imagen: sale del encabezado de cada fila.
    queryOne<{ photos: number; receipts: number; logos: number; qrs: number }>(
      `SELECT (SELECT COALESCE(sum(octet_length(photo)), 0) FROM events) AS photos,
              (SELECT COALESCE(sum(octet_length(receipt)), 0) FROM registrations) + (SELECT COALESCE(sum(octet_length(receipt)), 0) FROM subscription_payments) AS receipts,
              (SELECT COALESCE(sum(octet_length(logo)), 0) FROM event_teams) + (SELECT COALESCE(sum(octet_length(logo)), 0) FROM tournament_teams) AS logos,
              (SELECT COALESCE(sum(octet_length(qr_image)), 0) FROM organizers) + (SELECT COALESCE(sum(octet_length(qr_image)), 0) FROM app_settings) AS qrs`,
    ),
    // Si la base administrada no da permiso para medirse, el resto de la página sigue.
    queryOne<{ bytes: number }>(`SELECT pg_database_size(current_database()) AS bytes`).catch(() => null),
  ]);

  const measuredSince = usage[0]?.since ?? (await queryOne<{ day: string | null }>(`SELECT min(day)::text AS day FROM metric_counts`))?.day ?? null;
  const before = daily.slice(0, days);
  const current = daily.slice(days);
  const sum = (rows: DayRow[], key: DayKey) => rows.reduce((total, row) => total + row[key], 0);
  const summary = Object.fromEntries(
    DAY_KEYS.map((key) => {
      const metric = { value: sum(current, key), before: sum(before, key) };
      // El periodo anterior se midió a medias: comparar visitantes engañaría.
      const partial = key === "visitors" && (!measuredSince || measuredSince > previousFrom);
      return [key, { ...metric, change: partial ? null : change(metric.value, metric.before) }];
    }),
  ) as Record<DayKey, Metric>;

  const counted = (name: string, dim: string) => usage.find((u) => u.name === name && u.dim === dim)?.count ?? 0;
  // Toda la lista, de más a menos: lo que nadie usó sale en 0, no escondido.
  const pick = (name: string, labels: Record<string, string>): Share[] =>
    Object.entries(labels)
      .map(([key, label]) => ({ key, label, count: counted(name, key) }))
      .sort((a, b) => b.count - a.count);
  const o = organizerFunnel!;
  const p = payments!;
  const organizerSteps: FunnelStep[] = [
    { label: "Veces que se vio la portada", value: counted("view", "inicio") },
    { label: "Creó su cuenta", value: o.accounts },
    { label: "Creó su primer versus", value: o.created },
    { label: "Tuvo un pago aprobado", value: o.charged },
    { label: "Pagó un plan", value: o.paid, waiting: o.trial, waitingText: o.trial === 1 ? "1 sigue en su prueba gratis: aún no le toca pagar." : `${o.trial} siguen en su prueba gratis: aún no les toca pagar.` },
  ];
  const playerSteps: FunnelStep[] = [
    { label: "Veces que se vio un versus", value: counted("view", "versus") },
    { label: "Empezó su inscripción", value: counted("action", "empezo_pago") },
    { label: "Eligió su captura", value: counted("action", "eligio_captura") },
    { label: "Envió su pago", value: p.sent },
    { label: "Pago aprobado", value: p.approved, waiting: p.pending, waitingText: p.pending === 1 ? "1 espera que lo revisen." : `${p.pending} esperan que los revisen.` },
  ];

  const by = (kind: string) => repeated.filter((r) => r.kind === kind);
  const weeks = new Map(cohorts.map((c) => [c.week, c.size]));
  const cohortTable: CohortRow[] = [...weeks].map(([week, size]) => {
    const back = Array.from({ length: COHORT_WEEKS - 1 }, (_, i) => {
      const monday = addDays(week, 7 * (i + 1));
      if (monday > today || !active!.since || addDays(monday, 6) < active!.since) return null;
      return cohorts.find((c) => c.week === week && c.n === i + 1)?.back ?? 0;
    });
    const index = (Date.parse(mondayOf(today)) - Date.parse(week)) / (7 * 86_400_000) - 1;
    return { week, size, back, current: index >= 0 ? index : null };
  });

  return {
    range,
    /** Primer día con visitas medidas, o null si todavía no hay. */
    measuredSince,
    summary,
    daily: current,
    organizerSteps,
    playerSteps,
    topEvents,
    topTournaments,
    /** Locales de los versus (sin los cancelados) y torneos creados en el periodo. */
    venues: venueUses(venueRows),
    repeated: {
      districts: by("district").map((r) => ({ label: r.district?.replace(/ (De|Del|Y)(?= )/g, (w) => w.toLowerCase()) ?? null, count: r.count })),
      modalities: by("modality").map((r) => ({ label: r.modality, count: r.count })),
      prices: by("price").map((r) => ({ cents: r.price_cents!, count: r.count })),
      sizes: by("size").map((r) => ({ capacity: r.capacity!, count: r.count })),
      /** dow: 0 = lunes. */
      slots: by("slot").map((r) => ({ dow: r.dow!, hour: r.hour!, count: r.count })),
    },
    active: active!,
    topOrganizers,
    leaving: { total: leaving[0]?.total ?? 0, list: leaving.map(({ name, email, last_day, created }): Leaving => ({ name, email, last_day, created })) },
    cohorts: cohortTable,
    sources: pick("source", SOURCES),
    devices: pick("device", DEVICES),
    themes: pick("theme", THEMES),
    pages: pick("view", PAGES),
    actions: pick("action", ACTIONS),
    hours: Array.from({ length: 24 }, (_, h) => counted("hour", String(h))),
    loads: usage.filter((u) => u.name === "load" && u.dim in PAGES && u.count > 0).map((u) => ({ key: u.dim, label: PAGES[u.dim as keyof typeof PAGES], ms: Math.round(u.total / u.count), count: u.count })),
    reviews: { total: p.reviewed, rejected: p.rejected, medianMinutes: p.median },
    storage: { database: database?.bytes ?? null, ...images! },
  };
}

export type Insights = Awaited<ReturnType<typeof insights>>;

/** El periodo en CSV: por día, los versus con más inscritos y el uso de la app. */
export function insightsCsv(data: Insights): string {
  const soles = (cents: number) => cents / 100;
  const shares = (group: string, list: Share[]) => list.map((s) => [group, s.label, s.count]);
  return toCsv([
    ["Día", "Visitantes", "Cuentas nuevas", "Versus creados", "Torneos creados", "Jugadores inscritos", "Pagado a organizadores (S/)", "Ingresos por planes (S/)"],
    ...data.daily.map((d) => [d.day, d.visitors, d.accounts, d.events, d.tournaments, d.players, soles(d.moved_cents), soles(d.plan_cents)]),
    [],
    ["Versus con más inscritos", "Organizador", "Cancha", "Distrito", "Inscritos", "% lleno"],
    ...data.topEvents.map((e) => [e.name, e.organizer, e.venue, e.district, e.players, e.filled]),
    [],
    ["Canchas más usadas", "Dirección", "Distrito", "Google Maps", "Versus", "Torneos", "Inscritos"],
    ...data.venues.map((v) => [v.venue, v.address, v.district, mapsLink(v), v.events, v.tournaments, v.players]),
    [],
    ["Local", "Campo y cancha", "Veces usada"],
    ...data.venues.flatMap((v) => [...v.courts.map((c) => [v.venue, c.label, c.count]), ...(v.unlabeled > 0 ? [[v.venue, "Sin indicar", v.unlabeled]] : [])]),
    [],
    ["Uso", "Detalle", "Veces"],
    ...shares("De dónde vienen", data.sources),
    ...shares("Dispositivo", data.devices),
    ...shares("Tema", data.themes),
    ...shares("Página", data.pages),
    ...shares("Acción", data.actions),
  ]);
}

// --- Errores -------------------------------------------------------------------------------------

export interface AppErrorRow {
  id: string;
  source: "SERVER" | "BROWSER";
  message: string;
  path: string;
  count: number;
  resolved: boolean;
  first_at: Date;
  last_at: Date;
}

/** Pendientes primero y, dentro de cada grupo, lo más reciente. */
export function listAppErrors() {
  return query<AppErrorRow>(`SELECT id, source, message, path, count, resolved, first_at, last_at FROM app_errors ORDER BY resolved, last_at DESC LIMIT 100`);
}

/** Para el distintivo del menú: si falla, no debe tumbar /admin. */
export async function pendingErrors(): Promise<number> {
  return (await queryOne<{ n: number }>(`SELECT count(*)::int AS n FROM app_errors WHERE NOT resolved`).catch(() => null))?.n ?? 0;
}

const resolveSchema = z.object({ resolved: z.boolean({ error: "Indica si quedó resuelto" }) });

export async function resolveAppError(id: string, input: unknown) {
  assertUuid(id, "El error");
  const { resolved } = parse(resolveSchema, input);
  if (!(await queryOne(`UPDATE app_errors SET resolved = $2 WHERE id = $1 RETURNING id`, [id, resolved]))) throw notFound("El error");
  return { ok: true };
}
