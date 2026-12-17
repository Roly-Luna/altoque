import { binaryResponse, organizerRoute } from "@/server/http";
import { getCompanyQr } from "@/server/plans";

export const GET = organizerRoute(async () => {
  const qr = await getCompanyQr();
  return binaryResponse(qr.qr_image, qr.qr_mime, "private, max-age=300");
});
