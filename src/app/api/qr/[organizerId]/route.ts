import { binaryResponse, publicRoute } from "@/server/http";
import { notFound } from "@/server/errors";
import { getQr } from "@/server/organizers";
import { assertUuid } from "@/server/validate";

// QR de Yape/Plin de la organizadora (público: lo ve quien va a pagar).
// Se cachea en el CDN para no consultar la base de datos en cada visita.
export const GET = publicRoute<{ organizerId: string }>(async ({ params }) => {
  assertUuid(params.organizerId, "El QR");
  const qr = await getQr(params.organizerId);
  if (!qr) throw notFound("El QR");
  return binaryResponse(qr.qr_image, qr.qr_mime, "public, max-age=300, s-maxage=3600");
});
