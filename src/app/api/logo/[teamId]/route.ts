import { binaryResponse, publicRoute } from "@/server/http";
import { getTeamLogo } from "@/server/tournaments";

export const GET = publicRoute<{ teamId: string }>(async ({ params }) => {
  const { logo, logo_mime } = await getTeamLogo(params.teamId);
  return binaryResponse(logo, logo_mime, "public, max-age=3600, s-maxage=86400");
});
