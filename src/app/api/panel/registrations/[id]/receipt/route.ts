import { binaryResponse, organizerRoute } from "@/server/http";
import { getReceipt } from "@/server/registrations";

// Comprobante privado: solo lo ve la organizadora dueña del evento.
export const GET = organizerRoute<{ id: string }>(async ({ organizer, params }) => {
  const receipt = await getReceipt(organizer.id, params.id);
  return binaryResponse(receipt.buffer, receipt.mime, "private, no-store");
});
