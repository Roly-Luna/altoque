import { clientIp, organizerRoute, rateLimit, readForm } from "@/server/http";
import { readReceipt } from "@/server/receipt";
import { participantSchema } from "@/lib/validators";
import { parse } from "@/server/validate";
import { readImage } from "@/server/images";
import { submitPayment } from "@/server/registrations";

export const POST = organizerRoute<{ slug: string }>(async ({ req, params, organizer }) => {
  rateLimit(`pay:${clientIp(req)}`, 12, 10 * 60 * 1000);
  rateLimit(`ocr:${organizer.id}`, 5, 10 * 60 * 1000);
  const form = await readForm(req);
  const receipt = await readImage(form.get("receipt"), 350_000, "la captura del pago");
  const guests = form.getAll("guests").map((g) => String(g));
  const participant = parse(participantSchema, {
    fullName: form.get("fullName"),
    docType: form.get("docType"),
    docNumber: form.get("docNumber"),
    spots: form.get("spots"),
    guests,
    method: form.get("method"),
    acceptTerms: form.get("acceptTerms") === "true",
  });
  const scan = await readReceipt(receipt.buffer, participant.method === "YAPE");
  return submitPayment(params.slug, { ...participant, ...scan }, receipt, organizer.id);
});
