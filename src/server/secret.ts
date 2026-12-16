import "server-only";
import { randomBytes } from "node:crypto";
import { query, queryOne } from "./db";
import { env } from "./env";

let stored: Promise<string> | undefined;

/**
 * Clave que firma las sesiones. Lo recomendado es la variable AUTH_SECRET (32+ caracteres).
 * Si falta, se genera una al azar y se guarda en la base de datos, para que nadie se quede sin entrar.
 */
export async function sessionSecret(): Promise<string> {
  const { AUTH_SECRET } = env();
  if (AUTH_SECRET) return AUTH_SECRET;
  stored ??= (async () => {
    console.warn(JSON.stringify({ level: "warn", message: "config.auth_secret_missing" }));
    await query(`UPDATE app_settings SET session_secret = $1 WHERE id = 1 AND session_secret IS NULL`, [randomBytes(32).toString("hex")]);
    const row = await queryOne<{ session_secret: string }>(`SELECT session_secret FROM app_settings WHERE id = 1`);
    return row!.session_secret;
  })();
  try {
    return await stored;
  } catch (error) {
    stored = undefined;
    throw error;
  }
}
