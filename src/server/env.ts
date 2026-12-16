import "server-only";
import { z } from "zod";

// Variables de entorno validadas. En Amplify se configuran por entorno:
//   aws amplifygen3 var set AUTH_SECRET --secret --env production
const bool = z
  .enum(["true", "false"])
  .optional()
  .transform((v) => v === "true");

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  APP_URL: z.url().optional(),
  AUTH_SECRET: z.string().min(32, { error: "AUTH_SECRET debe tener al menos 32 caracteres" }),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  // Botón "Entrar como demo" SOLO para pruebas locales. Nunca activarlo en Amplify.
  ALLOW_DEV_LOGIN: bool,
  TRIAL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  // Mientras no se cobre, la prueba vencida solo muestra un aviso.
  ENFORCE_TRIAL: bool,
  RECEIPT_RETENTION_DAYS: z.coerce.number().int().min(7).max(365).default(30),
});

export type Env = z.infer<typeof schema>;
let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error(`Configuración inválida: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
    }
    cached = parsed.data;
  }
  return cached;
}

export function googleConfigured() {
  const e = env();
  return !!e.GOOGLE_CLIENT_ID && !!e.GOOGLE_CLIENT_SECRET;
}

/** El acceso demo solo existe en local: flag explícito y la app servida en localhost. */
export function devLoginEnabled(origin: string) {
  if (!env().ALLOW_DEV_LOGIN) return false;
  const host = new URL(origin).hostname;
  return host === "localhost" || host === "127.0.0.1";
}
