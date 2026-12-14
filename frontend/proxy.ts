import { NextResponse, type NextRequest } from "next/server";

// Comprobación OPTIMISTA (solo presencia de cookie) para redirigir rápido a
// /login. La autorización real ocurre en el servidor (layouts y API).
const SESSION_COOKIE = "altoque_session";

export function proxy(request: NextRequest) {
  if (!request.cookies.has(SESSION_COOKIE)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/profile/:path*", "/admin/:path*"],
};
