import { NextResponse } from "next/server";
import { publicRoute } from "@/server/http";
import { SESSION_COOKIE } from "@/server/session";

export const POST = publicRoute(async () => {
  const res = NextResponse.json({ data: { ok: true } });
  res.cookies.delete(SESSION_COOKIE);
  return res;
});
