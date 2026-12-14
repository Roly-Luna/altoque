import { route } from "@backend/middleware/api";
import { getDashboardSummary } from "@backend/modules/organizers/dashboard.service";

export const GET = route("organizer", async ({ org }) => getDashboardSummary(org));
