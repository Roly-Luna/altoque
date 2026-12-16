import { NextResponse, type NextRequest } from "next/server";
import { devLoginEnabled } from "@/server/env";
import { appOrigin } from "@/server/http";
import { signInWithGoogle } from "@/server/organizers";
import { cookieOptions, createSessionToken, SESSION_COOKIE } from "@/server/session";

// Acceso de demostración SOLO en local (ALLOW_DEV_LOGIN=true y localhost), para probar el panel
// sin configurar Google. En Amplify esta ruta responde 404.
export async function POST(req: NextRequest) {
  const origin = appOrigin(req);
  if (!devLoginEnabled(origin) || req.headers.get("x-altoque") !== "1") {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "No disponible." } }, { status: 404 });
  }
  const organizer = await signInWithGoogle({ sub: "local-demo", email: "demo@altoque.local", name: "Organizadora Demo" });
  const session = createSessionToken(organizer.id, organizer.session_version);
  const res = NextResponse.json({ data: { ok: true } });
  res.cookies.set(SESSION_COOKIE, session.token, cookieOptions(session.maxAge, origin));
  return res;
}
