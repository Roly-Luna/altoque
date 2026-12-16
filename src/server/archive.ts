import "server-only";
import { transaction } from "./db";
import { APPROVED_TOTALS } from "./finance";

/** Un lote por visita; las visitas simultáneas no esperan por el mismo partido. */
export async function archiveOldEvents(organizerId: string, batchSize = 25) {
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 100) throw new RangeError("Lote inválido");
  return transaction(async (client) => {
    const { rows } = await client.query<{ id: string }>(
      `SELECT e.id FROM events e
        WHERE e.organizer_id = $1 AND e.ends_at <= now() - interval '168 hours'
          AND NOT EXISTS (SELECT 1 FROM registrations r WHERE r.event_id = e.id AND r.status = 'PENDING')
        ORDER BY e.ends_at, e.id LIMIT $2 FOR UPDATE OF e SKIP LOCKED`,
      [organizerId, batchSize],
    );
    if (!rows.length) return 0;

    // Nueva instantánea tras bloquear: incluye pagos confirmados mientras se elegía el lote.
    // Solo se borran los partidos resumidos; ON DELETE CASCADE elimina registros y capturas.
    const result = await client.query(
      `WITH archived AS (
         INSERT INTO event_finance_archive
           (event_id, organizer_id, starts_at, ends_at, status, capacity, players, yape_cents, plin_cents)
         SELECT e.id, e.organizer_id, e.starts_at, e.ends_at, e.status, e.capacity, ${APPROVED_TOTALS}
           FROM events e LEFT JOIN registrations r ON r.event_id = e.id
          WHERE e.organizer_id = $1 AND e.id = ANY($2::uuid[])
          GROUP BY e.id HAVING COUNT(*) FILTER (WHERE r.status = 'PENDING') = 0
         RETURNING event_id
       )
       DELETE FROM events e USING archived a WHERE e.id = a.event_id AND e.organizer_id = $1`,
      [organizerId, rows.map(({ id }) => id)],
    );
    return result.rowCount ?? 0;
  });
}
