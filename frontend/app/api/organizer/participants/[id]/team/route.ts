import { readJson, route } from "@backend/middleware/api";
import { assignParticipantToTeam } from "@backend/modules/teams/team.service";

export const PUT = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) =>
  assignParticipantToTeam(org, params.id, await readJson(req)),
);
