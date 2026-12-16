import { appOrigin, clientIp, publicRoute, rateLimit, readJson } from "@/server/http";
import { signUp } from "@/server/password";
import { parse } from "@/server/validate";
import { signUpSchema } from "@/lib/validators";

// Crea la cuenta y envía el correo de confirmación. No inicia sesión hasta confirmar.
export const POST = publicRoute(async ({ req }) => {
  rateLimit(`signup:${clientIp(req)}`, 8, 60 * 60_000);
  await signUp(appOrigin(req), parse(signUpSchema, await readJson(req)));
  return { ok: true };
});
