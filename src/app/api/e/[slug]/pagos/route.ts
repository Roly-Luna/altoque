import { appOrigin, clientIp, publicRoute, rateLimit, readForm } from "@/server/http";
import { notifyPaymentSubmitted } from "@/server/notify";
import { verifiedReading } from "@/server/receipt-ai";
import { readImage } from "@/server/images";
import { submitPayment } from "@/server/registrations";

// El participante (sin cuenta) envía su pago: datos + captura comprimida en el navegador.
export const POST = publicRoute<{ slug: string }>(async ({ req, params }) => {
  rateLimit(`pay:${clientIp(req)}`, 12, 10 * 60 * 1000);
  const form = await readForm(req);
  const receipt = await readImage(form.get("receipt"), 900_000, "la captura del pago");
  const guests = form.getAll("guests").map((g) => String(g));
  // Si la captura se leyó con IA, mandan esos valores (firmados para esta imagen), no los del navegador.
  const ai = await verifiedReading(form.get("aiToken"), params.slug, receipt.buffer);
  const result = await submitPayment(
    params.slug,
    {
      fullName: form.get("fullName"),
      spots: form.get("spots"),
      guests,
      method: form.get("method"),
      operationNumber: ai?.operationNumber ?? form.get("operationNumber"),
      receiptAmountCents: ai?.amountCents ?? form.get("receiptAmountCents"),
      email: form.get("email") ?? "",
      sameNameOk: form.get("sameNameOk") === "true",
      keepers: form.getAll("keepers").map((k) => String(k)),
      acceptTerms: form.get("acceptTerms") === "true",
    },
    receipt,
    ai?.paidAt ?? null,
  );
  await notifyPaymentSubmitted(result.code, appOrigin(req));
  return result;
});
