import { binaryResponse, ownerRoute } from "@/server/http";
import { getPlanReceipt } from "@/server/plans";

export const GET = ownerRoute<{ id: string }>(async ({ params }) => {
  const receipt = await getPlanReceipt(params.id);
  return binaryResponse(receipt.buffer, receipt.mime, "private, no-store");
});
