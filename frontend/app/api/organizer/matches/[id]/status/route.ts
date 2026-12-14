import { readJson, route } from "@backend/middleware/api";
import { changeMatchStatus } from "@backend/modules/matches/match.service";

export const POST = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) =>
  changeMatchStatus(org, params.id, await readJson(req)),
);
