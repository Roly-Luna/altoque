import "server-only";

// Variables de entorno. En Amplify se configuran por entorno (production / preview) y
// un cambio solo se aplica en el siguiente deploy.
//
// Una variable ausente o mal escrita NUNCA debe tumbar una página: se usa un valor seguro
// y el problema se informa en /api/health (solo el nombre de la variable, nunca su valor).

/** Correo del dueño: siempre administra /admin, aunque falte OWNER_EMAILS. Solo vale confirmado (ver session.ts). */
const OWNER_EMAIL = "roly.lunat@gmail.com";

const read = (name: string) => process.env[name]?.trim() || undefined;
const days = (name: string, fallback: number) => {
  const n = Number(read(name) ?? fallback);
  return Number.isInteger(n) && n >= 1 && n <= 365 ? n : fallback;
};

function originOf(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return url.origin;
  } catch {
    return undefined;
  }
}

const isLocalHost = (origin: string) => ["localhost", "127.0.0.1"].includes(new URL(origin).hostname);

/**
 * URL pública de la app, o undefined si hay que deducirla de la petición (entornos preview).
 * En producción Amplify entrega AMPLIFY_APP_URL: corrige un APP_URL que apunte a localhost
 * o a otro dominio *.amplify.app. APP_URL solo hace falta con un dominio propio.
 */
function appUrl(): string | undefined {
  const own = originOf(read("APP_URL"));
  if (!read("AMPLIFY_BACKEND_BRANCH_ARN")) return own;
  const assigned = originOf(read("AMPLIFY_APP_URL"));
  if (!own || isLocalHost(own)) return assigned;
  return assigned && own.endsWith(".amplify.app") ? assigned : own;
}

function smtp(): Env["SMTP"] {
  const host = read("SMTP_HOST");
  const user = read("SMTP_USER");
  const from = read("MAIL_FROM") ?? user;
  if (!host || !from) return undefined;
  const port = Number(read("SMTP_PORT") ?? 465);
  return { host, port: Number.isInteger(port) && port > 0 ? port : 465, user, pass: read("SMTP_PASS"), from };
}

export interface Env {
  APP_URL?: string;
  AUTH_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** Autenticación administrada de Amplify (correo y contraseña). */
  BACKEND_URL?: string;
  BACKEND_KEY?: string;
  /** Correos con acceso a /admin: los de la variable y, siempre, el del dueño. */
  OWNER_EMAILS: string[];
  ALLOW_DEV_LOGIN: boolean;
  TRIAL_DAYS: number;
  RECEIPT_RETENTION_DAYS: number;
  /** Correo saliente (opcional). Sin SMTP_HOST los avisos por correo no se envían. */
  SMTP?: { host: string; port: number; user?: string; pass?: string; from: string };
  /** Solo local: los correos se entregan al emulador para verlos en /correos. */
  MAIL_CAPTURE_URL?: string;
  /** Lectura de capturas con IA (Adaption Labs). Opcional: sin ella se usa el OCR del navegador. */
  ADAPTION_API_KEY?: string;
  ADAPTION_BASE_URL: string;
}

export function env(): Env {
  const secret = read("AUTH_SECRET");
  return {
    APP_URL: appUrl(),
    AUTH_SECRET: secret && secret.length >= 32 ? secret : undefined,
    GOOGLE_CLIENT_ID: read("GOOGLE_CLIENT_ID"),
    GOOGLE_CLIENT_SECRET: read("GOOGLE_CLIENT_SECRET"),
    BACKEND_URL: read("AMPLIFY_BACKEND_URL")?.replace(/\/+$/, ""),
    BACKEND_KEY: read("AMPLIFY_BACKEND_PUBLISHABLE_KEY"),
    OWNER_EMAILS: [...new Set([...(read("OWNER_EMAILS") ?? "").toLowerCase().split(/[\s,;]+/).filter(Boolean), OWNER_EMAIL])],
    // Botones de acceso demo SOLO para pruebas locales. Nunca activarlo en Amplify.
    ALLOW_DEV_LOGIN: read("ALLOW_DEV_LOGIN") === "true",
    TRIAL_DAYS: days("TRIAL_DAYS", 15),
    RECEIPT_RETENTION_DAYS: days("RECEIPT_RETENTION_DAYS", 7),
    SMTP: smtp(),
    MAIL_CAPTURE_URL: read("MAIL_CAPTURE_URL"),
    ADAPTION_API_KEY: read("ADAPTION_API_KEY"),
    ADAPTION_BASE_URL: (originOf(read("ADAPTION_BASE_URL")) ?? "https://api.prod.adaptionlabs.ai").replace(/\/+$/, ""),
  };
}

/** Nombres de las variables que faltan o no sirven. */
export function configIssues(): string[] {
  const e = env();
  return [
    !e.AUTH_SECRET && "AUTH_SECRET",
    !e.GOOGLE_CLIENT_ID && "GOOGLE_CLIENT_ID",
    !e.GOOGLE_CLIENT_SECRET && "GOOGLE_CLIENT_SECRET",
    !passwordConfigured() && "AMPLIFY_BACKEND_URL",
    !!read("APP_URL") && !originOf(read("APP_URL")) && "APP_URL",
  ].filter((v): v is string => !!v);
}

/** Funciones opcionales: se informan en /api/health sin marcar la configuración como incompleta. */
export function optionalFeatures() {
  const e = env();
  return { email: e.SMTP ? "on" : e.MAIL_CAPTURE_URL ? "local" : "off", receiptAI: e.ADAPTION_API_KEY ? "on" : "off" };
}

export function googleConfigured() {
  const e = env();
  return !!e.GOOGLE_CLIENT_ID && !!e.GOOGLE_CLIENT_SECRET;
}

export function passwordConfigured() {
  const e = env();
  return !!e.BACKEND_URL && !!e.BACKEND_KEY;
}

/** El acceso demo solo existe en local: flag explícito, fuera de Amplify y la app servida en localhost. */
export function devLoginEnabled(origin: string) {
  return env().ALLOW_DEV_LOGIN && !read("AMPLIFY_BACKEND_BRANCH_ARN") && isLocalHost(origin);
}
