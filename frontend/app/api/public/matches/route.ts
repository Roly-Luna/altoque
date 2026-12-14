import { route } from "@backend/middleware/api";
import { listPublicMatches } from "@backend/modules/events/public.service";

export const GET = route("public", async () => listPublicMatches());
