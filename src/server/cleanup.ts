import "server-only";
import { transaction } from "./db";
import { env } from "./env";

// Limpieza para que la base de datos no se llene. No hay tareas programadas: corre al abrir un panel,
// como mucho una vez por hora por instancia.
// Solo quita IMÁGENES (las deja en NULL) y poda métricas viejas. Nunca borra versus, torneos, pagos ni el QR de cobro.

const EVERY_MS = 60 * 60_000;
let nextRun = 0;

/** Desde cuándo se borran también fotos, logos y capturas de planes. Antes se avisa en el panel (ver Términos, punto 7). */
export const IMAGES_FROM = Date.parse("2026-12-29T00:00:00-05:00");
export const imagesNoticeActive = () => Date.now() < IMAGES_FROM;

export interface CleanupResult {
  /** Capturas de pago de los jugadores. */
  receipts: number;
  /** Capturas de pago de los planes. */
  planReceipts: number;
  photos: number;
  logos: number;
  /** Filas de métricas y errores antiguos. */
  metrics: number;
}

/** Se puede llamar en cada visita: nunca lanza y casi siempre no hace nada. */
export async function maybeCleanup(): Promise<void> {
  if (Date.now() < nextRun) return;
  nextRun = Date.now() + EVERY_MS;
  try {
    await runCleanup();
  } catch (error) {
    console.error(JSON.stringify({ level: "error", message: "cleanup.failed", error: error instanceof Error ? error.message : String(error) }));
  }
}

/** Limpia ahora y dice cuánto quitó. allImages = false: solo las capturas de jugadores y las de planes con más de 60 días. Si otra instancia ya está limpiando, no hace nada. */
export async function runCleanup(allImages = !imagesNoticeActive()): Promise<CleanupResult> {
  const days = env().RECEIPT_RETENTION_DAYS;
  const done: CleanupResult = { receipts: 0, planReceipts: 0, photos: 0, logos: 0, metrics: 0 };
  return transaction(async (client) => {
    const { rows } = await client.query<{ free: boolean }>(`SELECT pg_try_advisory_xact_lock(hashtext('altoque.cleanup')) AS free`);
    if (!rows[0]!.free) return done;
    const run = async (sql: string, params: unknown[] = [days]) => (await client.query(sql, params)).rowCount ?? 0;
    const old = `ends_at < now() - make_interval(days => $1)`;

    if (allImages) {
      done.photos = await run(`UPDATE events SET photo = NULL, photo_mime = NULL WHERE photo IS NOT NULL AND ${old}`);
      done.logos =
        (await run(`UPDATE event_teams t SET logo = NULL, logo_mime = NULL FROM events e WHERE e.id = t.event_id AND t.logo IS NOT NULL AND e.${old}`)) +
        // Un torneo suspendido o de varias fechas conserva sus logos mientras le falten partidos (60 días como mucho).
        (await run(
          `UPDATE tournament_teams t SET logo = NULL, logo_mime = NULL FROM tournaments o
            WHERE o.id = t.tournament_id AND t.logo IS NOT NULL AND o.${old}
              AND (o.ends_at < now() - interval '60 days'
                   OR NOT EXISTS (SELECT 1 FROM tournament_matches m WHERE m.tournament_id = o.id AND (m.home_goals IS NULL OR m.live)))`,
        ));
    }
    done.receipts = await run(`UPDATE registrations r SET receipt = NULL, receipt_mime = NULL FROM events e WHERE e.id = r.event_id AND r.receipt IS NOT NULL AND e.${old}`);
    done.planReceipts = await run(
      `UPDATE subscription_payments SET receipt = NULL, receipt_mime = NULL WHERE receipt IS NOT NULL AND reviewed_at < now() - make_interval(days => $1)`,
      [allImages ? days : 60],
    );

    const today = `(now() AT TIME ZONE 'America/Lima')::date`;
    done.metrics =
      (await run(`DELETE FROM metric_visits WHERE day < ${today} - 90`, [])) +
      (await run(`DELETE FROM metric_counts WHERE day < ${today} - 730`, [])) +
      (await run(`DELETE FROM organizer_activity WHERE day < ${today} - 400`, [])) +
      (await run(`DELETE FROM app_errors WHERE last_at < now() - interval '30 days'`, []));
    return done;
  });
}
