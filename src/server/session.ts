import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "./env";
import { sessionSecret } from "./secret";
import { queryOne } from "./db";
import { afterResponse, touchOrganizer } from "./metrics";

// Sesión sin tabla: cookie HttpOnly firmada con HMAC (AUTH_SECRET). Ahorra escrituras en la BD.
// Para cerrar todas las sesiones de una organizadora se incrementa organizers.session_version.

export const SESSION_COOKIE = "at_session";
const SESSION_DAYS = 30;

interface Payload {
  o: string; // organizer id
  v: number; // session_version
  e: number; // expira (ms)
}

async function sign(data: string) {
  return createHmac("sha256", await sessionSecret()).update(data).digest("base64url");
}

export async function encodeSigned(value: object): Promise<string> {
  const data = Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${data}.${await sign(data)}`;
}

export async function decodeSigned<T>(token: string | undefined): Promise<T | null> {
  if (!token) return null;
  const [data, signature] = token.split(".");
  if (!data || !signature) return null;
  const expected = Buffer.from(await sign(data));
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

export async function createSessionToken(organizerId: string, sessionVersion: number) {
  const payload: Payload = { o: organizerId, v: sessionVersion, e: Date.now() + SESSION_DAYS * 86_400_000 };
  return { token: await encodeSigned(payload), maxAge: SESSION_DAYS * 86_400 };
}

export interface Organizer {
  id: string;
  email: string;
  name: string;
  holder_name: string | null;
  yape_phone: string | null;
  plin_phone: string | null;
  qr_v: number | null;
  trial_ends_at: Date;
  paid_until: Date | null;
  event_credits: number;
  tournament_credits: number;
  /** Cuenta de la empresa (OWNER_EMAILS): administra suscripciones en /admin. */
  is_owner: boolean;
}

/** Organizadora de la sesión actual, o null. Verifica firma, expiración y versión. */
export async function readSession(token: string | undefined): Promise<Organizer | null> {
  const payload = await decodeSigned<Payload>(token);
  if (!payload || typeof payload.o !== "string" || payload.e < Date.now()) return null;
  const row = await queryOne<Omit<Organizer, "is_owner"> & { confirmed: boolean }>(
    `SELECT id, email, name, holder_name, yape_phone, plin_phone, octet_length(qr_image) AS qr_v, trial_ends_at,
            paid_until, event_credits, tournament_credits,
            (google_sub IS NOT NULL OR auth_user_id IS NOT NULL) AS confirmed
       FROM organizers WHERE id = $1 AND session_version = $2`,
    [payload.o, payload.v],
  );
  if (!row) return null;
  // Google y la contraseña solo enlazan la cuenta con el correo ya confirmado. Una cuenta de la versión anterior,
  // sin ninguno de los dos, nunca es de la empresa aunque tenga su correo.
  const { confirmed, ...organizer } = row;
  return { ...organizer, is_owner: confirmed && env().OWNER_EMAILS.includes(row.email) };
}

export async function currentOrganizer(): Promise<Organizer | null> {
  const store = await cookies();
  return readSession(store.get(SESSION_COOKIE)?.value);
}

/** Para páginas del panel: si no hay sesión, envía a /ingresar. */
export async function requireOrganizer(): Promise<Organizer> {
  const organizer = await currentOrganizer();
  if (!organizer) redirect("/ingresar");
  await afterResponse(() => touchOrganizer(organizer.id));
  return organizer;
}

/** Para /admin: quien no es de la empresa vuelve a su panel. */
export async function requireOwner(): Promise<Organizer> {
  const organizer = await requireOrganizer();
  if (!organizer.is_owner) redirect("/panel");
  return organizer;
}
