// Configuración del servidor validada con Zod. Se evalúa de forma perezosa para
// que `next build` no requiera variables de entorno reales.
import { z } from "zod";

const boolFromString = z
  .string()
  .optional()
  .transform((v) => v === "true" || v === "1");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: z.string().min(1, { error: "DATABASE_URL es obligatoria" }),
  APP_URL: z.string().url().default("http://localhost:3000"),
  AUTH_SECRET: z.string().min(32, { error: "AUTH_SECRET debe tener al menos 32 caracteres" }),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  COOKIE_SECURE: boolFromString,
  UPLOAD_DIR: z.string().default("./uploads"),
  MAX_UPLOAD_MB: z.coerce.number().min(1).max(25).default(5),
  MAIL_DRIVER: z.enum(["local", "console"]).default("local"),
  MAIL_FROM: z.string().default("Al Toque <no-reply@altoque.local>"),
  ENABLE_DEV_MAILBOX: boolFromString,
  EXPORT_RETENTION_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  RECEIPT_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(90),
  MAINTENANCE_INTERVAL_SECONDS: z.coerce.number().int().min(0).max(3600).default(60),
});

export type ServerEnv = z.infer<typeof envSchema>;

let cached: ServerEnv | null = null;

export function env(): ServerEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Configuración inválida: ${issues}`);
  }
  cached = parsed.data;
  return cached;
}

/** Solo para pruebas: fuerza a releer process.env. */
export function resetEnvCache() {
  cached = null;
}
