import { route } from "@backend/middleware/api";
import { getPublicEvent } from "@backend/modules/events/public.service";

export const GET = route<"optional", { slug: string }>("optional", async ({ params, user }) => getPublicEvent(params.slug, user?.id));
