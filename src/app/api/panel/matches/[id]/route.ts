import { organizerRoute, readJson } from "@/server/http";
import { updateMatch } from "@/server/tournaments";

export const PATCH = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => {
  await updateMatch(organizer.id, params.id, await readJson(req));
  return { ok: true };
});
