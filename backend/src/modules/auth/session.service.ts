// Sesiones persistentes del lado del servidor (tabla "sessions").
// La cookie HttpOnly contiene solo un token aleatorio; la BD guarda su HMAC.
import { env } from "../../config/env";
import { prisma } from "../../services/prisma";
import { hashToken, randomToken } from "../../utils/crypto";
import type { Role } from "../../generated/prisma/client";

export const SESSION_COOKIE = "altoque_session";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  roles: Role[];
}

export interface ActiveSession {
  sessionId: string;
  user: AuthUser;
  expiresAt: Date;
  /** true si se extendió la expiración y la cookie debe reenviarse. */
  renewed: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function sessionTtlMs() {
  return env().SESSION_TTL_DAYS * DAY_MS;
}

export async function createSession(userId: string, userAgent?: string | null) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + sessionTtlMs());
  await prisma.session.create({
    data: { tokenHash: hashToken(token), userId, expiresAt, userAgent: userAgent?.slice(0, 255) ?? null },
  });
  return { token, expiresAt };
}

/**
 * Valida el token de la cookie. Renueva la sesión (expiración deslizante)
 * cuando ya consumió más de la mitad de su vida útil.
 */
export async function validateSessionToken(
  token: string | undefined | null,
  options: { renew?: boolean } = {},
): Promise<ActiveSession | null> {
  const renew = options.renew ?? true;
  if (!token || token.length < 20 || token.length > 200) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, email: true, fullName: true, roles: true, isActive: true } } },
  });
  if (!session) return null;
  const now = Date.now();
  if (session.expiresAt.getTime() <= now || !session.user.isActive) {
    await prisma.session.deleteMany({ where: { id: session.id } });
    return null;
  }
  let expiresAt = session.expiresAt;
  let renewed = false;
  // Solo se renueva donde la respuesta puede reenviar la cookie (Route Handlers).
  if (renew && expiresAt.getTime() - now < sessionTtlMs() / 2) {
    expiresAt = new Date(now + sessionTtlMs());
    renewed = true;
    await prisma.session.update({ where: { id: session.id }, data: { expiresAt, lastUsedAt: new Date() } });
  }
  const { isActive: _isActive, ...user } = session.user;
  return { sessionId: session.id, user, expiresAt, renewed };
}

export async function revokeSessionToken(token: string | undefined | null) {
  if (!token) return;
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

export async function revokeAllSessions(userId: string) {
  await prisma.session.deleteMany({ where: { userId } });
}

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: env().COOKIE_SECURE,
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
  };
}
