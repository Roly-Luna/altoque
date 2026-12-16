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
  APP_URL: z.preprocess((value) => value === "" ? undefined : value,
    z.url({ protocol: /^https?$/ }).transform((url) => new URL(url).origin).optional()),
  AUTH_SECRET: z.string().trim().min(32).refine((s) => !s.startsWith("replace_with_")),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  // Botón "Entrar como demo" SOLO para pruebas locales. Nunca activarlo en Amplify.
  ALLOW_DEV_LOGIN: bool,
  TRIAL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  // Mientras no se cobre, la prueba vencida solo muestra un aviso.
  ENFORCE_TRIAL: bool,
});

export type Env = z.infer<typeof schema>;
let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error(`Configuración inválida: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`);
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
  if (env().NODE_ENV !== "development" || !env().ALLOW_DEV_LOGIN) return false;
  const host = new URL(origin).hostname;
  return host === "localhost" || host === "127.0.0.1";
}
