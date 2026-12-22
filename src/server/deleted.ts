import "server-only";
import type { PoolClient } from "pg";
import { query } from "./db";

export type DeletedKind = "EVENT" | "TOURNAMENT";
export interface DeletedItem {
  id: string;
  name: string;
  venue: string;
  starts_at: Date;
  ends_at: Date;
}

/** Los eliminados se ven por 90 días; después también se borra este registro. */
const KEEP = "90 days";

export async function rememberDeleted(client: PoolClient, organizerId: string, kind: DeletedKind, item: Omit<DeletedItem, "id">) {
  await client.query(`DELETE FROM deleted_items WHERE organizer_id = $1 AND deleted_at < now() - interval '${KEEP}'`, [organizerId]);
  await client.query(`INSERT INTO deleted_items (organizer_id, kind, name, venue, starts_at, ends_at) VALUES ($1, $2, $3, $4, $5, $6)`, [
    organizerId, kind, item.name, item.venue, item.starts_at, item.ends_at,
  ]);
}

export function listDeleted(organizerId: string, kind: DeletedKind) {
  return query<DeletedItem>(
    `SELECT id, name, venue, starts_at, ends_at FROM deleted_items
      WHERE organizer_id = $1 AND kind = $2 AND deleted_at >= now() - interval '${KEEP}' ORDER BY starts_at DESC LIMIT 60`,
    [organizerId, kind],
  );
}
