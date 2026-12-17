import { NextResponse, type NextRequest } from "next/server";
import { googleConfigured } from "@/server/env";
import { authorizationUrl, newOAuthState, OAUTH_COOKIE } from "@/server/google";
import { appOrigin } from "@/server/http";
import { cookieOptions, encodeSigned } from "@/server/session";

export async function GET(req: NextRequest) {
  const origin = appOrigin(req);
  if (!googleConfigured()) return NextResponse.redirect(new URL("/ingresar?error=google_no_configurado", origin));
  try {
    const state = newOAuthState();
    const response = NextResponse.redirect(authorizationUrl(state, origin));
    response.cookies.set(OAUTH_COOKIE, await encodeSigned(state), cookieOptions(600, origin));
    return response;
  } catch (error) {
    console.error(JSON.stringify({ level: "error", message: "auth.google_start_failed", error: error instanceof Error ? error.message : String(error) }));
    return NextResponse.redirect(new URL("/ingresar?error=google", origin));
  }
}
