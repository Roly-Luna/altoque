import { readJson, route } from "@backend/middleware/api";
import { createTeam, listTeams } from "@backend/modules/teams/team.service";

export const GET = route<"organizer", { id: string }>("organizer", async ({ org, params }) => listTeams(org, params.id));

export const POST = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) =>
  createTeam(org, params.id, await readJson(req)),
);
