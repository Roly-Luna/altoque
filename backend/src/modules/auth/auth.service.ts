import { env } from "../../config/env";
import { prisma } from "../../services/prisma";
import { audit } from "../../services/audit";
import { AppError, isUniqueViolation } from "../../utils/errors";
import { hashToken, randomToken } from "../../utils/crypto";
import { rateLimit } from "../../utils/rate-limit";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@shared/validators";
import { sendMail } from "../mail/mailer";
import { getDummyHash, hashPassword, verifyPassword } from "./password";
import { createSession, revokeAllSessions } from "./session.service";
import { parseInput } from "../../validators/parse";

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

export async function registerUser(input: unknown, meta: { ip?: string; userAgent?: string | null } = {}) {
  const data = parseInput(registerSchema, input);
  rateLimit(`register:${meta.ip ?? "unknown"}`, 10, 60 * 60 * 1000);
  const passwordHash = await hashPassword(data.password);
  try {
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: { email: data.email, fullName: data.fullName, passwordHash, roles: ["PLAYER"], profile: { create: {} } },
      });
      await audit(tx, { actorId: created.id, action: "user.registered", entityType: "User", entityId: created.id });
      return created;
    });
    const session = await createSession(user.id, meta.userAgent);
    return { user: { id: user.id, email: user.email, fullName: user.fullName, roles: user.roles }, session };
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError("CONFLICT", "Ya existe una cuenta con ese correo.", { email: "Este correo ya está registrado" });
    }
    throw error;
  }
}

export async function loginUser(input: unknown, meta: { ip?: string; userAgent?: string | null } = {}) {
  const data = parseInput(loginSchema, input);
  rateLimit(`login:${data.email}`, 10, 15 * 60 * 1000);
  rateLimit(`login-ip:${meta.ip ?? "unknown"}`, 50, 15 * 60 * 1000);
  const user = await prisma.user.findUnique({ where: { email: data.email } });
  // Siempre se verifica un hash para no revelar si el correo existe.
  const ok = await verifyPassword(user?.passwordHash ?? (await getDummyHash()), data.password);
  if (!user || !ok || !user.isActive) {
    throw new AppError("INVALID_CREDENTIALS", "Correo o contraseña incorrectos.");
  }
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  const session = await createSession(user.id, meta.userAgent);
  return { user: { id: user.id, email: user.email, fullName: user.fullName, roles: user.roles }, session };
}

/**
 * Solicita recuperación de contraseña. La respuesta es idéntica exista o no la
 * cuenta (evita enumeración de usuarios). El enlace se envía por el mailer.
 */
export async function requestPasswordReset(input: unknown, meta: { ip?: string } = {}) {
  const { email } = parseInput(forgotPasswordSchema, input);
  rateLimit(`forgot:${email}`, 5, 60 * 60 * 1000);
  rateLimit(`forgot-ip:${meta.ip ?? "unknown"}`, 20, 60 * 60 * 1000);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive) return;

  const token = randomToken();
  await prisma.$transaction([
    prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS) },
    }),
  ]);
  const link = `${env().APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
  await sendMail({
    to: user.email,
    userId: user.id,
    subject: "Restablece tu contraseña de Al Toque",
    body: [
      `Hola ${user.fullName},`,
      "",
      "Recibimos una solicitud para restablecer tu contraseña.",
      `Abre este enlace (válido por 30 minutos): ${link}`,
      "",
      "Si no fuiste tú, ignora este mensaje: tu contraseña no cambiará.",
      "",
      "— Al Toque",
    ].join("\n"),
  });
}

export async function resetPassword(input: unknown) {
  const data = parseInput(resetPasswordSchema, input);
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(data.token) } });
  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
    throw new AppError("VALIDATION_ERROR", "El enlace no es válido o ya venció. Solicita uno nuevo.");
  }
  const passwordHash = await hashPassword(data.password);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
    await tx.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } });
    await audit(tx, { actorId: record.userId, action: "user.password_reset", entityType: "User", entityId: record.userId });
  });
  // Cierra todas las sesiones abiertas tras el cambio de contraseña.
  await revokeAllSessions(record.userId);
}
