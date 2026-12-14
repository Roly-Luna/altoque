import { NextResponse } from "next/server";
import { route } from "@backend/middleware/api";
import { SESSION_COOKIE, revokeSessionToken } from "@backend/modules/auth/session.service";

export const POST = route("public", async ({ req }) => {
  await revokeSessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  const response = NextResponse.json({ data: { ok: true } });
  response.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return response;
});
