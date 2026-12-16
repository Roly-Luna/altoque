import { organizerRoute, rateLimit, readForm } from "@/server/http";
import { readImage } from "@/server/images";
import { submitPlanPayment } from "@/server/plans";

export const POST = organizerRoute(async ({ req, organizer }) => {
  rateLimit(`plan:${organizer.id}`, 10, 10 * 60_000);
  const form = await readForm(req);
  const receipt = await readImage(form.get("receipt"), 900_000, "la captura del pago");
  return submitPlanPayment(organizer, Object.fromEntries(["plan", "method", "operationNumber", "receiptAmountCents"].map((k) => [k, form.get(k)])), receipt);
});
