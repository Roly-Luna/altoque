import { organizerRoute, rateLimit, readJson } from "@/server/http";
import { confirmDni, lookupDni } from "@/server/dni";

// Paso 1: { dni } → nombre del titular y token. Paso 2: { token } → guarda el DNI.
export const POST = organizerRoute(async ({ req, organizer }) => {
  rateLimit(`dni:${organizer.id}`, 15, 10 * 60_000);
  const body = (await readJson(req)) as Record<string, unknown> | null;
  return body && typeof body === "object" && "token" in body ? confirmDni(organizer, body) : lookupDni(organizer, body);
});
