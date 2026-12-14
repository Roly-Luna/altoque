import { NextResponse } from "next/server";
import { readJson, route } from "@backend/middleware/api";
import { loginUser } from "@backend/modules/auth/auth.service";
import { SESSION_COOKIE, revokeSessionToken, sessionCookieOptions } from "@backend/modules/auth/session.service";

export const POST = route("public", async ({ req, ip }) => {
  const { user, session } = await loginUser(await readJson(req), { ip, userAgent: req.headers.get("user-agent") });
  // Rotación: si había una sesión previa en este navegador, se revoca.
  await revokeSessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  const response = NextResponse.json({ data: { user } });
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  return response;
});
