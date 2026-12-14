import { route } from "@backend/middleware/api";
import { cancelPlatformOrder } from "@backend/modules/subscriptions/subscription.service";
import { assertUuid } from "@backend/validators/parse";

export const POST = route<"organizer", { id: string }>("organizer", async ({ org, params }) =>
  cancelPlatformOrder(org, assertUuid(params.id, "La solicitud")),
);
