import { clientIp, publicRoute, rateLimit, readForm } from "@/server/http";
import { readImage } from "@/server/images";
import { submitPayment } from "@/server/registrations";

// El participante (sin cuenta) envía su pago: datos + captura comprimida en el navegador.
export const POST = publicRoute<{ slug: string }>(async ({ req, params }) => {
  rateLimit(`pay:${clientIp(req)}`, 12, 10 * 60 * 1000);
  const form = await readForm(req);
  const receipt = await readImage(form.get("receipt"), 900_000, "la captura del pago");
  const guests = form.getAll("guests").map((g) => String(g));
  return submitPayment(
    params.slug,
    {
      fullName: form.get("fullName"),
      docType: form.get("docType"),
      docNumber: form.get("docNumber"),
      spots: form.get("spots"),
      guests,
      method: form.get("method"),
      operationNumber: form.get("operationNumber"),
      receiptAmountCents: form.get("receiptAmountCents"),
      acceptTerms: form.get("acceptTerms") === "true",
    },
    receipt,
  );
});
