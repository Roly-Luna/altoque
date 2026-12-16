import { binaryResponse, publicRoute } from "@/server/http";
import { getEventPhoto } from "@/server/events";

// Foto de la cancha (pública). La URL lleva ?v=, así el CDN la cachea sin consultar la BD.
export const GET = publicRoute<{ eventId: string }>(async ({ params }) => {
  const { photo, photo_mime } = await getEventPhoto(params.eventId);
  return binaryResponse(photo, photo_mime, "public, max-age=3600, s-maxage=86400");
});
