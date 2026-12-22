import { organizerRoute, readJson } from "@/server/http";
import { removeManualPlayer, updateRegistration } from "@/server/registrations";

/** «Ya pagó» o cambia quiénes juegan de arquero. */
export const PATCH = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => updateRegistration(organizer.id, params.id, await readJson(req)));

/** Quita un jugador agregado a mano. */
export const DELETE = organizerRoute<{ id: string }>(async ({ organizer, params }) => {
  await removeManualPlayer(organizer.id, params.id);
  return { ok: true };
});
