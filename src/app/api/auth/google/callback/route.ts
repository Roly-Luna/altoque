import { NextResponse, type NextRequest } from "next/server";
import { exchangeCode, OAUTH_COOKIE, type OAuthState } from "@/server/google";
import { appOrigin } from "@/server/http";
import { signInWithGoogle } from "@/server/organizers";
import { decodeSigned } from "@/server/session";
import { landing, withSession } from "@/server/sign-in-response";
import { isAppError } from "@/server/errors";

export async function GET(req: NextRequest) {
  const origin = appOrigin(req);
  const fail = (reason: string) => {
    const res = NextResponse.redirect(new URL(`/ingresar?error=${encodeURIComponent(reason)}`, origin));
    res.cookies.delete(OAUTH_COOKIE);
    return res;
  };

  const state = await decodeSigned<OAuthState>(req.cookies.get(OAUTH_COOKIE)?.value).catch(() => null);
  const code = req.nextUrl.searchParams.get("code");
  if (req.nextUrl.searchParams.get("error")) return fail("cancelado");
  if (!state || state.exp < Date.now() || state.state !== req.nextUrl.searchParams.get("state") || !code) {
    return fail("sesion_expirada");
  }

  try {
    const profile = await exchangeCode(code, state, origin);
    const organizer = await signInWithGoogle(profile);
    const res = NextResponse.redirect(new URL(landing(organizer), origin));
    res.cookies.delete(OAUTH_COOKIE);
    return await withSession(res, organizer, origin);
  } catch (error) {
    if (isAppError(error) && error.code === "CONFLICT") return fail("cuenta_existente");
    if (isAppError(error) && error.code === "FORBIDDEN") return fail("correo_no_verificado");
    console.error(JSON.stringify({ level: "error", message: "auth.google_failed", error: error instanceof Error ? error.message : String(error) }));
    return fail("google");
  }
}
