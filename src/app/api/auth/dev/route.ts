import { NextResponse, type NextRequest } from "next/server";
import { devLoginEnabled } from "@/server/env";
import { appOrigin } from "@/server/http";
import { signInWithGoogle } from "@/server/organizers";
import { withSession } from "@/server/sign-in-response";

// Acceso de demostración SOLO en local (ALLOW_DEV_LOGIN=true y localhost), para probar sin
// configurar Google. En Amplify esta ruta responde 404. «dueno» entra como la empresa (/admin)
// si OWNER_EMAILS incluye dueno@altoque.local.
export async function POST(req: NextRequest) {
  const origin = appOrigin(req);
  if (!devLoginEnabled(origin) || req.headers.get("x-altoque") !== "1") {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "No disponible." } }, { status: 404 });
  }
  const owner = req.nextUrl.searchParams.get("como") === "dueno";
  const organizer = await signInWithGoogle(
    owner
      ? { sub: "local-owner", email: "dueno@altoque.local", name: "Al Toque Deportes (empresa)" }
      : { sub: "local-demo", email: "demo@altoque.local", name: "Organizadora Demo" },
  );
  return withSession(NextResponse.json({ data: { next: owner ? "/admin" : "/panel" } }), organizer, origin);
}
