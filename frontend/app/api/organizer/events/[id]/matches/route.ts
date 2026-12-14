import { readJson, route } from "@backend/middleware/api";
import { createMatch, listMatches } from "@backend/modules/matches/match.service";

export const GET = route<"organizer", { id: string }>("organizer", async ({ org, params }) => listMatches(org, params.id));

export const POST = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) =>
  createMatch(org, params.id, await readJson(req)),
);
