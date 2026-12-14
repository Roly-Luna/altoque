import { route } from "@backend/middleware/api";
import { generateTeams } from "@backend/modules/teams/team.service";

export const POST = route<"organizer", { id: string }>("organizer", async ({ org, params }) => ({
  created: await generateTeams(org, params.id),
}));
