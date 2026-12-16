import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { AppError } from "./errors";
import { env } from "./env";

// Inicio de sesión con Google (OpenID Connect, flujo "authorization code" + PKCE).
// Solo se aceptan cuentas con correo verificado por Google.

export const OAUTH_COOKIE = "at_oauth";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

export interface OAuthState {
  next?: string;
  state: string;
  verifier: string;
  nonce: string;
  exp: number;
}

export function newOAuthState(): OAuthState {
  return {
    state: randomBytes(16).toString("base64url"),
    verifier: randomBytes(32).toString("base64url"),
    nonce: randomBytes(16).toString("base64url"),
    exp: Date.now() + 10 * 60 * 1000,
  };
}

export function callbackUrl(origin: string) {
  return `${origin}/api/auth/google/callback`;
}

export function authorizationUrl(s: OAuthState, origin: string) {
  const params = new URLSearchParams({
    client_id: env().GOOGLE_CLIENT_ID!,
    redirect_uri: callbackUrl(origin),
    response_type: "code",
    scope: "openid email profile",
    state: s.state,
    nonce: s.nonce,
    code_challenge: createHash("sha256").update(s.verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `${AUTH_URL}?${params}`;
}

export interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
}

/**
 * Canjea el código por el id_token. El token llega directamente de Google por TLS
 * (OpenID Connect Core 3.1.3.7), así que se validan emisor, audiencia, vigencia y nonce.
 */
export async function exchangeCode(code: string, s: OAuthState, origin: string): Promise<GoogleProfile> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env().GOOGLE_CLIENT_ID!,
      client_secret: env().GOOGLE_CLIENT_SECRET!,
      redirect_uri: callbackUrl(origin),
      grant_type: "authorization_code",
      code_verifier: s.verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new AppError("UNAUTHENTICATED", "Google no aceptó el inicio de sesión. Inténtalo de nuevo.");
  const { id_token } = (await response.json()) as { id_token?: string };
  const payload = decodeJwtPayload(id_token);

  const validIssuer = payload.iss === "https://accounts.google.com" || payload.iss === "accounts.google.com";
  if (!validIssuer || payload.aud !== env().GOOGLE_CLIENT_ID || typeof payload.exp !== "number" || payload.exp * 1000 < Date.now()) {
    throw new AppError("UNAUTHENTICATED", "La respuesta de Google no es válida.");
  }
  if (payload.nonce !== s.nonce) throw new AppError("UNAUTHENTICATED", "La sesión de Google expiró. Inténtalo de nuevo.");
  if (payload.email_verified !== true || typeof payload.email !== "string") {
    throw new AppError("FORBIDDEN", "Tu correo de Google no está verificado.");
  }
  return {
    sub: String(payload.sub),
    email: payload.email.toLowerCase(),
    name: typeof payload.name === "string" && payload.name.trim() ? payload.name.trim().slice(0, 80) : payload.email.split("@")[0]!,
  };
}

function decodeJwtPayload(token: string | undefined): Record<string, unknown> {
  const part = token?.split(".")[1];
  if (!part) throw new AppError("UNAUTHENTICATED", "La respuesta de Google no es válida.");
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    throw new AppError("UNAUTHENTICATED", "La respuesta de Google no es válida.");
  }
}
