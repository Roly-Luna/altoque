import { NextResponse } from "next/server";
import { appOrigin, clientIp, publicRoute, rateLimit, readJson } from "@/server/http";
import { signInWithPassword } from "@/server/organizers";
import { verifyPassword } from "@/server/password";
import { landing, withSession } from "@/server/sign-in-response";
import { parse } from "@/server/validate";
import { loginSchema } from "@/lib/validators";

export const POST = publicRoute(async ({ req }) => {
  const data = parse(loginSchema, await readJson(req));
  rateLimit(`login:${clientIp(req)}`, 20, 10 * 60_000);
  rateLimit(`login:${data.email}`, 8, 10 * 60_000);
  const origin = appOrigin(req);
  const organizer = await signInWithPassword(await verifyPassword(origin, data));
  return withSession(NextResponse.json({ data: { next: landing(organizer) } }), organizer, origin);
});
