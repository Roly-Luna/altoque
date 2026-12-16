import { NextResponse, type NextRequest } from "next/server";
import { googleConfigured } from "@/server/env";
import { authorizationUrl, newOAuthState, OAUTH_COOKIE } from "@/server/google";
import { appOrigin } from "@/server/http";
import { cookieOptions, encodeSigned, returnPath } from "@/server/session";

export async function GET(req: NextRequest) {
  const origin = appOrigin(req);
  if (!googleConfigured()) {
    return NextResponse.redirect(new URL("/ingresar?error=google_no_configurado", origin));
  }
  const state = newOAuthState();
  state.next = returnPath(req.nextUrl.searchParams.get("next") ?? undefined);
  const response = NextResponse.redirect(authorizationUrl(state, origin));
  response.cookies.set(OAUTH_COOKIE, encodeSigned(state), cookieOptions(600, origin));
  return response;
}
