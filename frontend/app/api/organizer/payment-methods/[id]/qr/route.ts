import { readForm, route } from "@backend/middleware/api";
import { setPaymentMethodQr } from "@backend/modules/payments/payment-method.service";

export const POST = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) => {
  const form = await readForm(req);
  await setPaymentMethodQr(org, params.id, form.get("file"));
  return { ok: true };
});
