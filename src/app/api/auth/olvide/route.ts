import { appOrigin, clientIp, publicRoute, rateLimit, readJson } from "@/server/http";
import { requestReset } from "@/server/password";
import { encodeSigned } from "@/server/session";
import { parse } from "@/server/validate";
import { emailSchema } from "@/lib/validators";

// Responde igual exista o no la cuenta, para no revelar quién está registrado.
export const POST = publicRoute(async ({ req }) => {
  rateLimit(`mail:${clientIp(req)}`, 8, 60 * 60_000);
  const { email } = parse(emailSchema, await readJson(req));
  await requestReset(appOrigin(req), email, await encodeSigned({ reset: email, e: Date.now() + 2 * 3_600_000 }));
  return { ok: true };
});
