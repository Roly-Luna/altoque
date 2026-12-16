import { NextResponse } from "next/server";
import { authenticate } from "@/server/accounts";
import { appOrigin, clientIp, publicRoute, rateLimit, readJson } from "@/server/http";
import { cookieOptions, createSessionToken, SESSION_COOKIE } from "@/server/session";

export const POST = publicRoute(async ({ req }) => {
  rateLimit(`email:${clientIp(req)}`, 10, 60_000);
  const origin = appOrigin(req);
  const account = await authenticate(await readJson(req));
  const session = createSessionToken(account.id, account.session_version);
  const response = NextResponse.json({ data: { ok: true } });
  response.cookies.set(SESSION_COOKIE, session.token, cookieOptions(session.maxAge, origin));
  return response;
});
