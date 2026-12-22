import { organizerRoute, readJson } from "@/server/http";
import { setEventOptions } from "@/server/events";

/** Prende o apaga el marcador y los equipos armados. */
export const PATCH = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => {
  await setEventOptions(organizer.id, params.id, await readJson(req));
  return { ok: true };
});
