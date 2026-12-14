// Envoltorio único para todos los Route Handlers:
//  * Protección CSRF para métodos que modifican datos (Origin/Sec-Fetch-Site +
//    cabecera personalizada que un formulario de otro sitio no puede enviar).
//  * Autenticación por cookie HttpOnly de sesión y renovación deslizante.
//  * Autorización centralizada por nivel: público, usuario, organizador, admin.
//  * Errores consistentes: { error: { code, message, fields? } }.
import { NextResponse, type NextRequest } from "next/server";
import { AppError, isAppError, unauthenticated } from "../utils/errors";
import { logger } from "../utils/logger";
import {
  SESSION_COOKIE,
  sessionCookieOptions,
  validateSessionToken,
  type ActiveSession,
  type AuthUser,
} from "../modules/auth/session.service";
import { requireOrganizerContext, type OrganizerContext } from "../modules/organizers/organizer.service";
import { assertAdmin } from "../modules/admin/admin.service";

export const CSRF_HEADER = "x-altoque-request";

type AuthLevel = "public" | "optional" | "user" | "organizer" | "admin";

interface BaseCtx<P> {
  req: NextRequest;
  params: P;
  ip: string;
}
type CtxFor<A extends AuthLevel, P> = BaseCtx<P> &
  (A extends "public"
    ? { session: null }
    : A extends "optional"
      ? { session: ActiveSession | null; user: AuthUser | null }
      : A extends "organizer"
        ? { session: ActiveSession; user: AuthUser; org: OrganizerContext }
        : { session: ActiveSession; user: AuthUser });

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function checkCsrf(req: NextRequest) {
  if (!MUTATING.has(req.method)) return;
  if (req.headers.get(CSRF_HEADER) !== "1") throw new AppError("CSRF", "Solicitud no permitida.");
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && !["same-origin", "none"].includes(fetchSite)) throw new AppError("CSRF", "Solicitud no permitida.");
  const origin = req.headers.get("origin");
  if (origin) {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    let originHost: string | null = null;
    try {
      originHost = new URL(origin).host;
    } catch {
      originHost = null;
    }
    if (!host || originHost !== host) throw new AppError("CSRF", "Solicitud no permitida.");
  }
}

export function clientIp(req: NextRequest) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

export function errorResponse(error: unknown) {
  if (isAppError(error)) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message, ...(error.fields ? { fields: error.fields } : {}) } },
      { status: error.status },
    );
  }
  const code = (error as { code?: string } | null)?.code;
  if (code === "P2025") {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "El recurso no existe." } }, { status: 404 });
  }
  logger.error("api.unhandled_error", { error: error instanceof Error ? error : String(error) });
  return NextResponse.json(
    { error: { code: "INTERNAL", message: "Ocurrió un error inesperado. Inténtalo de nuevo." } },
    { status: 500 },
  );
}

export function route<A extends AuthLevel, P = Record<string, string>>(
  auth: A,
  handler: (ctx: CtxFor<A, P>) => Promise<unknown>,
) {
  return async (req: NextRequest, context: { params: Promise<P> }) => {
    let session: ActiveSession | null = null;
    try {
      checkCsrf(req);
      const params = (await context?.params) ?? ({} as P);
      const base = { req, params, ip: clientIp(req) };
      let ctx: Record<string, unknown> = { ...base, session: null };
      if (auth !== "public") {
        session = await validateSessionToken(req.cookies.get(SESSION_COOKIE)?.value);
        if (!session && auth !== "optional") throw unauthenticated();
        ctx = { ...base, session, user: session?.user ?? null };
        if (auth === "admin") assertAdmin(session!.user);
        if (auth === "organizer") ctx.org = await requireOrganizerContext(session!.user.id);
      }
      const result = await handler(ctx as CtxFor<A, P>);
      const response =
        result instanceof Response ? result : NextResponse.json({ data: result ?? null }, { status: req.method === "POST" ? 201 : 200 });
      if (session?.renewed && response instanceof NextResponse) {
        response.cookies.set(SESSION_COOKIE, req.cookies.get(SESSION_COOKIE)!.value, sessionCookieOptions(session.expiresAt));
      }
      return response;
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/** Lee JSON del cuerpo con un error claro si no es válido. */
export async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new AppError("VALIDATION_ERROR", "El cuerpo de la solicitud no es JSON válido.");
  }
}

export async function readForm(req: NextRequest): Promise<FormData> {
  try {
    return await req.formData();
  } catch {
    throw new AppError("VALIDATION_ERROR", "El formulario enviado no es válido.");
  }
}

/** Respuesta para descargar archivos privados (sin caché compartida). */
export function fileResponse(buffer: Buffer, mime: string, options: { fileName?: string; inline?: boolean; cache?: "private" | "public" } = {}) {
  const headers = new Headers({
    "Content-Type": mime,
    "Content-Length": String(buffer.length),
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": options.cache === "public" ? "public, max-age=300" : "private, no-store",
  });
  if (options.fileName) {
    headers.set(
      "Content-Disposition",
      `${options.inline ? "inline" : "attachment"}; filename="${options.fileName.replace(/[^\w.-]/g, "_")}"`,
    );
  }
  return new Response(new Uint8Array(buffer), { status: 200, headers });
}
