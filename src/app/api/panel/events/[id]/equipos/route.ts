import { organizerRoute, readJson } from "@/server/http";
import { trackAction } from "@/server/metrics";
import { saveLineup } from "@/server/registrations";

/** Guarda en qué equipo juega cada jugador. drawn: los equipos salieron del sorteo, no se movieron a mano. */
export const PATCH = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => {
  const body = await readJson(req);
  await saveLineup(organizer.id, params.id, body);
  if ((body as { drawn?: unknown }).drawn === true) await trackAction("sorteo");
  return { ok: true };
});
