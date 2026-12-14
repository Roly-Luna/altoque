import { readJson, route } from "@backend/middleware/api";
import { reviewPayment } from "@backend/modules/payments/payment.service";

export const POST = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) =>
  reviewPayment(org, params.id, await readJson(req)),
);
