import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { queryOne } from "./db";
import { env } from "./env";
import { AppError } from "./errors";
import { parse } from "./validate";

const derive = promisify(scrypt);
const credentials = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email({ error: "Revisa tu correo." })),
  password: z.string().min(10, "Usa al menos 10 caracteres.").max(128),
});
const schema = z.discriminatedUnion("mode", [
  credentials.extend({ mode: z.literal("signup"), name: z.string().trim().min(3, "Escribe tu nombre completo.").max(80) }),
  credentials.extend({ mode: z.literal("login") }),
]);

interface Account { id: string; session_version: number }

export async function authenticate(input: unknown): Promise<Account> {
  const data = parse(schema, input);
  if (data.mode === "signup") {
    const salt = randomBytes(16).toString("hex");
    const hash = await derive(data.password, salt, 64) as Buffer;
    const account = await queryOne<Account>(
      `INSERT INTO organizers (email, name, holder_name, password_hash, trial_ends_at)
       VALUES ($1, $2, $2, $3, now() + make_interval(days => $4))
       ON CONFLICT (email) DO NOTHING RETURNING id, session_version`,
      [data.email, data.name, `${salt}:${hash.toString("hex")}`, env().TRIAL_DAYS],
    );
    if (!account) throw new AppError("CONFLICT", "Este correo ya tiene cuenta. Inicia sesión con el método que usaste al registrarte.");
    return account;
  }
  const row = await queryOne<Account & { password_hash: string | null }>(
    "SELECT id, session_version, password_hash FROM organizers WHERE email = $1", [data.email],
  );
  const [salt, stored] = row?.password_hash?.split(":") ?? [];
  const hash = await derive(data.password, salt ?? "unavailable", 64) as Buffer;
  if (!row || !stored || !timingSafeEqual(hash, Buffer.from(stored, "hex"))) {
    throw new AppError("UNAUTHENTICATED", "Revisa el correo y la contraseña o usa Google si te registraste con Google.");
  }
  return { id: row.id, session_version: row.session_version };
}
