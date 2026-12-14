import { route } from "@backend/middleware/api";
import { listEventParticipants } from "@backend/modules/participants/participant.service";

export const GET = route<"organizer", { id: string }>("organizer", async ({ org, params }) => listEventParticipants(org, params.id));
