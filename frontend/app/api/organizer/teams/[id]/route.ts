import { readJson, route } from "@backend/middleware/api";
import { deleteTeam, updateTeam } from "@backend/modules/teams/team.service";

export const PATCH = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) =>
  updateTeam(org, params.id, await readJson(req)),
);

export const DELETE = route<"organizer", { id: string }>("organizer", async ({ org, params }) => {
  await deleteTeam(org, params.id);
  return { ok: true };
});
