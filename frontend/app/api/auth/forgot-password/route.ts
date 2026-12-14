import { readJson, route } from "@backend/middleware/api";
import { requestPasswordReset } from "@backend/modules/auth/auth.service";

// Respuesta idéntica exista o no la cuenta (no revela qué correos están registrados).
export const POST = route("public", async ({ req, ip }) => {
  await requestPasswordReset(await readJson(req), { ip });
  return { ok: true };
});
