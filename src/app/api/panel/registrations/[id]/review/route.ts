import { appOrigin, organizerRoute, readJson } from "@/server/http";
import { notifyPaymentReviewed } from "@/server/notify";
import { reviewPayment } from "@/server/registrations";

export const POST = organizerRoute<{ id: string }>(async ({ req, organizer, params }) => {
  const result = await reviewPayment(organizer.id, params.id, await readJson(req));
  await notifyPaymentReviewed(result.id, appOrigin(req));
  return result;
});
