import { fileResponse, route } from "@backend/middleware/api";
import { getReceiptForViewer } from "@backend/modules/payments/payment.service";
import { readStoredFile } from "@backend/services/storage";

/** Comprobante privado: solo el jugador que lo subió o el organizador dueño. */
export const GET = route<"user", { id: string }>("user", async ({ user, params }) => {
  const receipt = await getReceiptForViewer(user.id, params.id);
  const buffer = await readStoredFile(receipt.storageKey);
  const ext = receipt.mimeType === "application/pdf" ? "pdf" : receipt.mimeType.split("/")[1];
  return fileResponse(buffer, receipt.mimeType, { fileName: `comprobante-${receipt.id.slice(0, 8)}.${ext}`, inline: true });
});
