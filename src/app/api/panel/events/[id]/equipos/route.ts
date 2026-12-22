import { organizerRoute, readJson } from "@/server/http";
import { saveLineup } from "@/server/registrations";

/** Guarda en qué equipo juega cada jugador. */
export const PATCH = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => {
  await saveLineup(organizer.id, params.id, await readJson(req));
  return { ok: true };
});
