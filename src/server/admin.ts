import "server-only";
import { query, queryOne, transaction } from "./db";
import { env } from "./env";
import { invalidState, notFound } from "./errors";
import { assertUuid } from "./validate";
import { deleteEvent } from "./events";
import { deleteTournament } from "./tournaments";

// Lo que la empresa puede eliminar desde /admin. Todo es definitivo.

export type AdminItemKind = "versus" | "torneo";
export interface AdminItem {
  kind: AdminItemKind;
  id: string;
  slug: string;
  name: string;
  venue: string;
  starts_at: Date;
  ends_at: Date;
  organizer: string;
  email: string;
  /** Jugadores con pago (en revisión o aprobado). Los torneos no tienen. */
  players: number;
}

/** Todos los versus y torneos: primero los de fecha más reciente. */
export function listAllItems(search = "") {
  return query<AdminItem>(
    `SELECT * FROM (
       SELECT 'versus' AS kind, e.id, e.slug, e.name, e.venue, e.starts_at, e.ends_at, o.name AS organizer, o.email,
              (SELECT COALESCE(sum(r.spots), 0)::int FROM registrations r WHERE r.event_id = e.id AND r.status IN ('PENDING', 'APPROVED')) AS players
         FROM events e JOIN organizers o ON o.id = e.organizer_id
       UNION ALL
       SELECT 'torneo', t.id, t.slug, t.name, t.venue, t.starts_at, t.ends_at, o.name, o.email, 0
         FROM tournaments t JOIN organizers o ON o.id = t.organizer_id) x
      WHERE $1 = '' OR strpos(lower(concat_ws(' ', name, venue, organizer, email)), lower($1)) > 0
      ORDER BY starts_at DESC LIMIT 200`,
    [search.trim().slice(0, 60)],
  );
}

/** Igual que cuando lo elimina quien organiza: también devuelve el pase si aún no empezaba. */
export async function adminDeleteItem(kind: string, id: string) {
  if (kind !== "versus" && kind !== "torneo") throw notFound("Eso");
  assertUuid(id, kind === "versus" ? "El versus" : "El torneo");
  const row = await queryOne<{ organizer_id: string }>(`SELECT organizer_id FROM ${kind === "versus" ? "events" : "tournaments"} WHERE id = $1`, [id]);
  if (!row) throw notFound(kind === "versus" ? "El versus" : "El torneo");
  await (kind === "versus" ? deleteEvent : deleteTournament)(row.organizer_id, id);
}

/** Borra la cuenta con todo lo suyo (ON DELETE CASCADE): versus, torneos, jugadores y pagos de sus planes. */
export async function deleteOrganizer(id: string) {
  assertUuid(id, "La cuenta");
  await transaction(async (client) => {
    const { rows } = await client.query<{ email: string }>(`SELECT email FROM organizers WHERE id = $1 FOR UPDATE`, [id]);
    if (!rows[0]) throw notFound("La cuenta");
    if (env().OWNER_EMAILS.includes(rows[0].email)) throw invalidState("Esta es una cuenta de la empresa: no se puede eliminar.");
    // Columna de una versión anterior, sin cascada: se suelta para que no impida el borrado.
    await client.query(`UPDATE registrations SET player_id = NULL WHERE player_id = $1`, [id]);
    await client.query(`DELETE FROM organizers WHERE id = $1`, [id]);
  });
}
