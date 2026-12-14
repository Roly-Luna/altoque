import { route } from "@backend/middleware/api";
import { deleteGoal } from "@backend/modules/matches/match.service";

export const DELETE = route<"organizer", { id: string }>("organizer", async ({ org, params }) => deleteGoal(org, params.id));
