import { readForm, route } from "@backend/middleware/api";
import { submitPayment } from "@backend/modules/payments/payment.service";

/** Envío del comprobante (multipart): imagen o PDF + número de operación opcional. */
export const POST = route<"user", { id: string }>("user", async ({ req, user, params }) => {
  const form = await readForm(req);
  const payment = await submitPayment(user.id, params.id, {
    methodType: form.get("methodType"),
    operationNumber: form.get("operationNumber") ?? undefined,
    file: form.get("file"),
  });
  return { id: payment.id, status: payment.status };
});
