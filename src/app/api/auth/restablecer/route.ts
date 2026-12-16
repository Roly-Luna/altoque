import { appOrigin, clientIp, publicRoute, rateLimit, readJson } from "@/server/http";
import { revokeSessionsByEmail } from "@/server/organizers";
import { resetPassword } from "@/server/password";
import { decodeSigned } from "@/server/session";
import { parse } from "@/server/validate";
import { resetSchema } from "@/lib/validators";

export const POST = publicRoute(async ({ req }) => {
  rateLimit(`reset:${clientIp(req)}`, 10, 60 * 60_000);
  const { token, ref, password } = parse(resetSchema, await readJson(req));
  await resetPassword(appOrigin(req), token, password);
  // Quien tenía la contraseña anterior queda fuera en todos los dispositivos.
  const signed = await decodeSigned<{ reset?: string; e: number }>(ref);
  if (signed?.reset && signed.e > Date.now()) await revokeSessionsByEmail(signed.reset);
  return { ok: true };
});
