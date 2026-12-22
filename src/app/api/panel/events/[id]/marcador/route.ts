import { organizerRoute, readJson } from "@/server/http";
import { updateEventScore } from "@/server/events";

export const PATCH = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => {
  await updateEventScore(organizer.id, params.id, await readJson(req));
  return { ok: true };
});
