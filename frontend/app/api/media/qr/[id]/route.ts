import { fileResponse, route } from "@backend/middleware/api";
import { getQrForViewer } from "@backend/modules/payments/payment-method.service";
import { mimeForKey, readStoredFile } from "@backend/services/storage";

export const GET = route<"user", { id: string }>("user", async ({ user, params }) => {
  const key = await getQrForViewer(user.id, params.id);
  return fileResponse(await readStoredFile(key), mimeForKey(key));
});
