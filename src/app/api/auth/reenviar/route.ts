import { appOrigin, clientIp, publicRoute, rateLimit, readJson } from "@/server/http";
import { resendVerification } from "@/server/password";
import { parse } from "@/server/validate";
import { emailSchema } from "@/lib/validators";

export const POST = publicRoute(async ({ req }) => {
  rateLimit(`mail:${clientIp(req)}`, 8, 60 * 60_000);
  await resendVerification(appOrigin(req), parse(emailSchema, await readJson(req)).email);
  return { ok: true };
});
