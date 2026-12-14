import { readJson, route } from "@backend/middleware/api";
import { deleteMatch, updateMatch } from "@backend/modules/matches/match.service";

export const PATCH = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) =>
  updateMatch(org, params.id, await readJson(req)),
);

export const DELETE = route<"organizer", { id: string }>("organizer", async ({ org, params }) => {
  await deleteMatch(org, params.id);
  return { ok: true };
});
