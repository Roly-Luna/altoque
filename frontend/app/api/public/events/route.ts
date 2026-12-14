import { route } from "@backend/middleware/api";
import { listPublicEvents } from "@backend/modules/events/public.service";

/** Eventos públicos: sin datos personales de participantes. */
export const GET = route("public", async ({ req }) => listPublicEvents(Object.fromEntries(req.nextUrl.searchParams)));
