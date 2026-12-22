import "server-only";
import { isUniqueViolation, query, queryOne } from "./db";
import { AppError } from "./errors";
import { trackAction } from "./metrics";
import { trialDays } from "./plans";
import { parse } from "./validate";
import { profileSchema } from "@/lib/validators";
import type { GoogleProfile } from "./google";
import type { PasswordProfile } from "./password";

interface SessionRow {
  id: string;
  session_version: number;
}

/**
 * Crea la cuenta la primera vez que alguien entra, o la recupera. Una cuenta por correo: entrar con Google
 * y con contraseña lleva a la misma, porque ambos caminos exigen el correo verificado.
 */
async function signIn(identity: { column: "google_sub" | "auth_user_id"; id: string; email: string; name: string }) {
  const { column, id, email, name } = identity;
  const find = () => queryOne<SessionRow>(`SELECT id, session_version FROM organizers WHERE ${column} = $1`, [id]);
  const existing = await find();
  if (existing) return { ...existing, created: false };

  // Mismo correo, otro método: se enlaza. Un google_sub distinto nunca se reemplaza.
  // Se cierran las sesiones previas: la cuenta pudo crearse antes sin confirmar el correo.
  const linked = await queryOne<SessionRow>(
    `UPDATE organizers SET ${column} = $2, session_version = session_version + 1 WHERE email = $1 ${column === "google_sub" ? "AND google_sub IS NULL" : ""} RETURNING id, session_version`,
    [email, id],
  );
  if (linked) return { ...linked, created: false };
  try {
    const created = await queryOne<SessionRow>(
      `INSERT INTO organizers (${column}, email, name, holder_name, trial_ends_at)
       VALUES ($1, $2, $3, $3, now() + make_interval(days => $4))
       RETURNING id, session_version`,
      [id, email, name, await trialDays()],
    );
    await trackAction("registro");
    return { ...created!, created: true };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // Dos inicios de sesión simultáneos de la misma persona: el segundo reutiliza la cuenta.
    const row = await find();
    if (row) return { ...row, created: false };
    throw new AppError("CONFLICT", "Ya existe una cuenta con ese correo.");
  }
}

export const signInWithGoogle = (p: GoogleProfile) => signIn({ column: "google_sub", id: p.sub, email: p.email, name: p.name });
export const signInWithPassword = (p: PasswordProfile) => signIn({ column: "auth_user_id", id: p.id, email: p.email, name: p.name });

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

/** Cierra las sesiones de un correo (tras cambiar la contraseña). */
export async function revokeSessionsByEmail(email: string) {
  await query(`UPDATE organizers SET session_version = session_version + 1 WHERE email = $1`, [email]);
}
