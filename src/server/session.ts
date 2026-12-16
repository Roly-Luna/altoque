import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "./env";
import { queryOne } from "./db";
import { cache } from "react";

export function returnPath(path?: string) {
  return typeof path === "string" && /^\/(?:e\/[a-z0-9-]{1,90}|p\/[2-9A-HJKMNP-Z]{10}|panel(?:\/(?:eventos|torneos)\/nuevo)?)$/.test(path) ? path : "/panel";
}

// Sesión sin tabla: cookie HttpOnly firmada con HMAC (AUTH_SECRET). Ahorra escrituras en la BD.
// Para cerrar todas las sesiones de una organizadora se incrementa organizers.session_version.

export const SESSION_COOKIE = "at_session";
const SESSION_DAYS = 30;

interface Payload {
  o: string; // organizer id
  v: number; // session_version
  e: number; // expira (ms)
}

function sign(data: string) {
  return createHmac("sha256", env().AUTH_SECRET).update(data).digest("base64url");
}

export function encodeSigned(value: object): string {
  const data = Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${data}.${sign(data)}`;
}

export function decodeSigned<T>(token: string | undefined): T | null {
  if (!token) return null;
  const [data, signature] = token.split(".");
  if (!data || !signature) return null;
  const expected = Buffer.from(sign(data));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    return JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function cookieOptions(maxAgeSeconds: number, appUrl: string) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: appUrl.startsWith("https://"),
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export function createSessionToken(organizerId: string, sessionVersion: number) {
  const payload: Payload = { o: organizerId, v: sessionVersion, e: Date.now() + SESSION_DAYS * 86_400_000 };
  return { token: encodeSigned(payload), maxAge: SESSION_DAYS * 86_400 };
}

export interface Organizer {
  id: string;
  email: string;
  name: string;
  holder_name: string | null;
  yape_phone: string | null;
  plin_phone: string | null;
  has_qr: boolean;
  trial_ends_at: Date;
}

/** Organizadora de la sesión actual, o null. Verifica firma, expiración y versión. */
export async function readSession(token: string | undefined): Promise<Organizer | null> {
  const payload = decodeSigned<Payload>(token);
  if (!payload || typeof payload.o !== "string" || payload.e < Date.now()) return null;
  return queryOne<Organizer>(
    `SELECT id, email, name, holder_name, yape_phone, plin_phone, qr_image IS NOT NULL AS has_qr, trial_ends_at
       FROM organizers WHERE id = $1 AND session_version = $2`,
    [payload.o, payload.v],
  );
}

export const currentOrganizer = cache(async (): Promise<Organizer | null> => {
  const store = await cookies();
  return readSession(store.get(SESSION_COOKIE)?.value);
});

/** Para páginas del panel: si no hay sesión, envía a /ingresar. */
export async function requireOrganizer(): Promise<Organizer> {
  const organizer = await currentOrganizer();
  if (!organizer) redirect("/ingresar");
  return organizer;
}
