import { readJson, route } from "@backend/middleware/api";
import { addGoal } from "@backend/modules/matches/match.service";

export const POST = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) =>
  addGoal(org, params.id, await readJson(req)),
);
