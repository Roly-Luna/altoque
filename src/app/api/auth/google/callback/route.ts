import { NextResponse, type NextRequest } from "next/server";
import { exchangeCode, OAUTH_COOKIE, type OAuthState } from "@/server/google";
import { appOrigin } from "@/server/http";
import { signInWithGoogle } from "@/server/organizers";
import { cookieOptions, createSessionToken, decodeSigned, returnPath, SESSION_COOKIE } from "@/server/session";
import { isAppError } from "@/server/errors";

export async function GET(req: NextRequest) {
  const origin = appOrigin(req);
  const fail = (reason: string) => {
    const res = NextResponse.redirect(new URL(`/ingresar?error=${encodeURIComponent(reason)}&next=${encodeURIComponent(returnPath(state?.next))}`, origin));
    res.cookies.delete(OAUTH_COOKIE);
    return res;
  };

  const state = decodeSigned<OAuthState>(req.cookies.get(OAUTH_COOKIE)?.value);
  const code = req.nextUrl.searchParams.get("code");
  if (req.nextUrl.searchParams.get("error")) return fail("cancelado");
  if (!state || state.exp < Date.now() || state.state !== req.nextUrl.searchParams.get("state") || !code) {
    return fail("sesion_expirada");
  }

  try {
    const profile = await exchangeCode(code, state, origin);
    const organizer = await signInWithGoogle(profile);
    const session = createSessionToken(organizer.id, organizer.session_version);
    const next = returnPath(state.next);
    const res = NextResponse.redirect(new URL(organizer.created && next === "/panel" ? "/panel/cobros?bienvenida=1" : next, origin));
    res.cookies.delete(OAUTH_COOKIE);
    res.cookies.set(SESSION_COOKIE, session.token, cookieOptions(session.maxAge, origin));
    return res;
  } catch (error) {
    if (isAppError(error) && error.code === "CONFLICT") return fail("cuenta_existente");
    if (isAppError(error) && error.code === "FORBIDDEN") return fail("correo_no_verificado");
    console.error(JSON.stringify({ level: "error", message: "auth.google_failed", error: error instanceof Error ? error.message : String(error) }));
    return fail("google");
  }
}
