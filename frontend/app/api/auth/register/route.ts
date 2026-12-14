import { NextResponse } from "next/server";
import { readJson, route } from "@backend/middleware/api";
import { registerUser } from "@backend/modules/auth/auth.service";
import { SESSION_COOKIE, sessionCookieOptions } from "@backend/modules/auth/session.service";

export const POST = route("public", async ({ req, ip }) => {
  const { user, session } = await registerUser(await readJson(req), { ip, userAgent: req.headers.get("user-agent") });
  const response = NextResponse.json({ data: { user } }, { status: 201 });
  response.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
  return response;
});
