import { readJson, route } from "@backend/middleware/api";
import { resetPassword } from "@backend/modules/auth/auth.service";

export const POST = route("public", async ({ req }) => {
  await resetPassword(await readJson(req));
  return { ok: true };
});
