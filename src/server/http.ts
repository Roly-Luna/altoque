import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { AppError, isAppError } from "./errors";
import { readSession, SESSION_COOKIE, type Organizer } from "./session";
import { originFrom } from "./url";
import { afterResponse, recordError } from "./metrics";

// Envoltorio común de las rutas /api: sesión, protección CSRF, errores JSON consistentes.

export const CSRF_HEADER = "x-altoque";

export function appOrigin(req: NextRequest): string {
  return originFrom(req.headers);
}

function assertSameOrigin(req: NextRequest) {
  if (req.headers.get(CSRF_HEADER) !== "1") throw new AppError("FORBIDDEN", "Solicitud no permitida.");
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") throw new AppError("FORBIDDEN", "Solicitud no permitida.");
  const origin = req.headers.get("origin");
  // «null» u otro origen que no es una dirección: también se rechaza.
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== req.headers.get("host")) && origin !== appOrigin(req)) {
    throw new AppError("FORBIDDEN", "Solicitud no permitida.");
  }
}

export function errorResponse(error: unknown, path = "/api") {
  if (isAppError(error)) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message, ...(error.fields ? { fields: error.fields } : {}) } },
      { status: error.status },
    );
  }
  const message = error instanceof Error ? error.message : String(error);
  console.error(JSON.stringify({ level: "error", message: "api.unhandled", error: message }));
  void afterResponse(() => recordError({ source: "SERVER", message, path }));
  return NextResponse.json({ error: { code: "INTERNAL", message: "Ocurrió un error. Inténtalo de nuevo." } }, { status: 500 });
}

type Params = Record<string, string>;
interface Ctx<P extends Params> {
  req: NextRequest;
  params: P;
}

/** Ruta pública (sin sesión). Las que modifican datos exigen la cabecera CSRF. */
export function publicRoute<P extends Params = Params>(handler: (ctx: Ctx<P>) => Promise<unknown>) {
  return async (req: NextRequest, context: { params: Promise<P> }) => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") assertSameOrigin(req);
      const result = await handler({ req, params: await context.params });
      return result instanceof Response ? result : NextResponse.json({ data: result ?? null }, { status: req.method === "POST" ? 201 : 200 });
    } catch (error) {
      return errorResponse(error, new URL(req.url).pathname);
    }
  };
}

/** Ruta del panel: requiere sesión de organizadora. */
export function organizerRoute<P extends Params = Params>(
  handler: (ctx: Ctx<P> & { organizer: Organizer }) => Promise<unknown>,
) {
  return publicRoute<P>(async (ctx) => {
    const organizer = await readSession(ctx.req.cookies.get(SESSION_COOKIE)?.value);
    if (!organizer) throw new AppError("UNAUTHENTICATED", "Inicia sesión para continuar.");
    return handler({ ...ctx, organizer });
  });
}

/** Ruta de /admin: solo las cuentas de la empresa (OWNER_EMAILS). */
export function ownerRoute<P extends Params = Params>(handler: (ctx: Ctx<P> & { organizer: Organizer }) => Promise<unknown>) {
  return organizerRoute<P>(async (ctx) => {
    if (!ctx.organizer.is_owner) throw new AppError("NOT_FOUND", "No disponible.");
    return handler(ctx);
  });
}

export async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new AppError("VALIDATION_ERROR", "Cuerpo de la solicitud inválido.");
  }
}

export async function readForm(req: NextRequest): Promise<FormData> {
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > 2_000_000) throw new AppError("PAYLOAD_TOO_LARGE", "El archivo es demasiado grande.");
  try {
    return await req.formData();
  } catch {
    throw new AppError("VALIDATION_ERROR", "Formulario inválido.");
  }
}

export function binaryResponse(body: Uint8Array, mime: string, cache: string) {
  return new NextResponse(Buffer.from(body), {
    headers: {
      "Content-Type": mime,
      "Cache-Control": cache,
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// Límite simple por instancia (protege de abusos obvios; la BD tiene unicidad anti-duplicados).
const hits = new Map<string, { count: number; reset: number }>();
export function rateLimit(key: string, max: number, windowMs: number) {
  if (process.env.NODE_ENV === "test") return;
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    if (hits.size > 5000) hits.clear();
    return;
  }
  entry.count += 1;
  if (entry.count > max) throw new AppError("RATE_LIMITED", "Demasiados intentos. Espera un momento.");
}

export function clientIp(req: NextRequest) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}
