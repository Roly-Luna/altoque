import { clientIp, publicRoute, rateLimit, readForm } from "@/server/http";
import { readImage } from "@/server/images";
import { AppError } from "@/server/errors";
import { getPublicEvent, isOpenForPayments } from "@/server/events";
import { readReceiptWithAI, signReading } from "@/server/receipt-ai";

// Lee la captura con IA antes de pagar. Solo para eventos abiertos, para que no sirva de lector gratis.
export const POST = publicRoute<{ slug: string }>(async ({ req, params }) => {
  rateLimit(`ai:${clientIp(req)}`, 20, 10 * 60 * 1000);
  const event = await getPublicEvent(params.slug);
  if (!event || !isOpenForPayments(event)) throw new AppError("NOT_FOUND", "Este versus ya no recibe pagos.");
  const form = await readForm(req);
  const image = await readImage(form.get("receipt"), 900_000, "la captura del pago");
  const reading = await readReceiptWithAI(image);
  if (!reading) return { reading: null, token: null };
  return { reading, token: await signReading(params.slug, image.buffer, reading) };
});
