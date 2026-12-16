import "server-only";
import { isUniqueViolation, query, queryOne } from "./db";
import { AppError } from "./errors";
import { env } from "./env";
import { parse } from "./validate";
import { profileSchema } from "@/lib/validators";
import type { GoogleProfile } from "./google";

interface SessionRow {
  id: string;
  session_version: number;
}

/**
 * Crea la cuenta la primera vez que la organizadora entra con Google, o la recupera.
 * Una cuenta por persona: se identifica por el "sub" de Google y el correo es único.
 */
export async function signInWithGoogle(profile: GoogleProfile): Promise<SessionRow & { created: boolean }> {
  const existing = await queryOne<SessionRow>(`SELECT id, session_version FROM organizers WHERE google_sub = $1`, [profile.sub]);
  if (existing) return { ...existing, created: false };

  const sameEmail = await queryOne<{ id: string }>(`SELECT id FROM organizers WHERE email = $1`, [profile.email]);
  if (sameEmail) {
    throw new AppError("CONFLICT", "Ya existe una cuenta con ese correo. Entra con la misma cuenta de Google con la que te registraste.");
  }
  try {
    const created = await queryOne<SessionRow>(
      `INSERT INTO organizers (google_sub, email, name, holder_name, trial_ends_at)
       VALUES ($1, $2, $3, $3, now() + make_interval(days => $4))
       RETURNING id, session_version`,
      [profile.sub, profile.email, profile.name, env().TRIAL_DAYS],
    );
    return { ...created!, created: true };
  } catch (error) {
    // Dos inicios de sesión simultáneos de la misma persona: el segundo reutiliza la cuenta.
    if (isUniqueViolation(error)) {
      const row = await queryOne<SessionRow>(`SELECT id, session_version FROM organizers WHERE google_sub = $1`, [profile.sub]);
      if (row) return { ...row, created: false };
      throw new AppError("CONFLICT", "Ya existe una cuenta con ese correo.");
    }
    throw error;
  }
}

export async function updateProfile(organizerId: string, input: unknown) {
  const data = parse(profileSchema, input);
  await query(
    `UPDATE organizers SET name = $2, holder_name = $3, yape_phone = $4, plin_phone = $5 WHERE id = $1`,
    [organizerId, data.name, data.holderName, data.yapePhone, data.plinPhone],
  );
  return data;
}

export async function setQr(organizerId: string, image: { buffer: Buffer; mime: string } | null) {
  await query(`UPDATE organizers SET qr_image = $2, qr_mime = $3 WHERE id = $1`, [organizerId, image?.buffer ?? null, image?.mime ?? null]);
}

export async function getQr(organizerId: string) {
  return queryOne<{ qr_image: Buffer; qr_mime: string }>(
    `SELECT qr_image, qr_mime FROM organizers WHERE id = $1 AND qr_image IS NOT NULL`,
    [organizerId],
  );
}

/** Cierra la sesión en todos los dispositivos. */
export async function revokeSessions(organizerId: string) {
  await query(`UPDATE organizers SET session_version = session_version + 1 WHERE id = $1`, [organizerId]);
}

export function trialStatus(trialEndsAt: Date, now = new Date()) {
  const daysLeft = Math.ceil((trialEndsAt.getTime() - now.getTime()) / 86_400_000);
  return { daysLeft: Math.max(daysLeft, 0), expired: daysLeft <= 0, blocked: daysLeft <= 0 && env().ENFORCE_TRIAL };
}
