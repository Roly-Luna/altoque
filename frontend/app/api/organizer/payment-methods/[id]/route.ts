import { readJson, route } from "@backend/middleware/api";
import { deletePaymentMethod, updatePaymentMethod } from "@backend/modules/payments/payment-method.service";

export const PATCH = route<"organizer", { id: string }>("organizer", async ({ req, org, params }) =>
  updatePaymentMethod(org, params.id, await readJson(req)),
);

export const DELETE = route<"organizer", { id: string }>("organizer", async ({ org, params }) => {
  await deletePaymentMethod(org, params.id);
  return { ok: true };
});
