import "server-only";
import { createHash } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { query } from "./db";
import { env } from "./env";
import { sessionSecret } from "./secret";
import { toLimaParts } from "@/lib/format";
import { ACTIONS, PAGES, THEMES, type Action, type Beacon, type Device, type Page, type Source, type Theme } from "@/lib/metrics";

// Métricas propias y registro de errores. Regla de oro: medir nunca rompe ni frena la app, así que
// lo que se exporta aquí no lanza (salvo count). Los nombres válidos están en @/lib/metrics.

/** Las acciones que el navegador puede avisar. El resto las cuenta el servidor cuando de verdad ocurren. */
export const CLIENT_ACTIONS = ["cta_organizar", "compartir", "copiar_link", "abrir_maps", "empezo_pago", "eligio_captura"] as const satisfies readonly Action[];
export type ClientAction = (typeof CLIENT_ACTIONS)[number];

const keysOf = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

/** Lo que acepta POST /api/m. */
export const beaconSchema = z.discriminatedUnion("t", [
  z.object({
    t: z.literal("view"),
    page: z.enum(keysOf(PAGES)),
    // Un dato secundario raro no debe perder la visita.
    ref: z.string().max(100).optional().catch(undefined),
    theme: z.enum(keysOf(THEMES)).optional().catch(undefined),
    ms: z.number().optional().catch(undefined),
  }),
  z.object({ t: z.literal("action"), action: z.enum(CLIENT_ACTIONS) }),
  z.object({ t: z.literal("error"), message: z.string().min(1).max(1000), path: z.string().max(500) }),
]) satisfies z.ZodType<Beacon>;

/** Ejecuta fn sin dejar escapar errores: solo quedan en los logs. */
async function quiet(what: string, fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (error) {
    console.warn(JSON.stringify({ level: "warn", message: "metrics.failed", what, error: error instanceof Error ? error.message : String(error) }));
  }
}

/** Corre fn después de responder. Fuera de una petición (pruebas, scripts) corre en el momento. */
export async function afterResponse(fn: () => Promise<unknown>): Promise<void> {
  const safe = () => quiet("after", fn);
  try {
    after(safe);
  } catch {
    await safe();
  }
}

// --- Contadores --------------------------------------------------------------------------------

type Counter = { name: string; dim: string; n?: number; total?: number };

async function bump(day: string, counters: Counter[]) {
  // Siempre en el mismo orden: dos visitas simultáneas no se bloquean entre sí.
  const rows = [...counters].sort((a, b) => (`${a.name} ${a.dim}` < `${b.name} ${b.dim}` ? -1 : 1));
  await query(
    `INSERT INTO metric_counts (day, name, dim, count, total)
     SELECT $1::date, * FROM unnest($2::text[], $3::text[], $4::int[], $5::bigint[])
     ON CONFLICT (day, name, dim) DO UPDATE SET count = metric_counts.count + EXCLUDED.count, total = metric_counts.total + EXCLUDED.total`,
    [day, rows.map((r) => r.name), rows.map((r) => r.dim), rows.map((r) => r.n ?? 1), rows.map((r) => r.total ?? 0)],
  );
}

/** Suma en el contador de hoy (día de Lima). */
export async function count(name: string, dim: string, n = 1, total = 0) {
  await bump(toLimaParts(new Date()).date, [{ name, dim, n, total }]);
}

/** Cuenta una acción. Llamarla después del COMMIT: nunca lanza. */
export async function trackAction(action: Action): Promise<void> {
  if (!Object.hasOwn(ACTIONS, action)) return;
  await quiet("action", () => count("action", action));
}

// --- Visitas -----------------------------------------------------------------------------------

/** Buscadores, vistas previas de links y monitores. «Cubot» es una marca de celulares. */
const BOTS = /(?<!cu)bot|crawl|spider|slurp|preview|facebookexternalhit|facebookcatalog|meta-external|meta-webindexer|whatsapp\/|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|axios|node|okhttp|go-http/i;
export const isBot = (ua: string) => ua.trim().length < 10 || BOTS.test(ua);

export function deviceOf(ua: string): Device {
  if (/ipad|tablet|kindle|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) return "tablet";
  return /mobi|iphone|ipod|android/i.test(ua) ? "celular" : "computadora";
}

/** ref: utm_source o el dominio de donde viene. Los navegadores dentro de las apps se reconocen por su user-agent. */
export function sourceOf(ref: string | undefined, ua: string): Source {
  const r = (ref ?? "").trim().toLowerCase().replace(/^www\./, "");
  const own = env().APP_URL;
  const direct = !r || (!!own && new URL(own).hostname.replace(/^www\./, "") === r) || r.startsWith("accounts.google."); // al volver de «Entrar con Google»
  if (!direct) {
    if (/whatsapp|^wa(\.me)?$/.test(r)) return "whatsapp";
    if (/instagram|^ig$/.test(r)) return "instagram";
    if (/facebook|messenger|^fb(\.(com|me|watch))?$/.test(r)) return "facebook";
    if (/tiktok/.test(r)) return "tiktok";
    if (/^google$|^google\.[a-z.]+$|^com\.google\.android\.googlequicksearchbox$/.test(r)) return "google";
    return "otro";
  }
  if (/instagram/i.test(ua)) return "instagram";
  if (/\bFB(AN|AV|_IAB)\b/.test(ua)) return "facebook";
  if (/tiktok|musical_ly|bytedance/i.test(ua)) return "tiktok";
  return "directo";
}

/** Tope de huellas nuevas por día: un programa que cambia de user-agent no llena la base. Pasado el tope solo se cuentan vistas. */
const MAX_VISITORS_PER_DAY = 20_000;

interface View {
  page: Page;
  ref?: string;
  theme?: Theme;
  /** Tiempo de carga de la página. */
  ms?: number;
  ip: string;
  ua: string;
}

/** Cuenta una vista y, si es la primera del día de ese visitante, de dónde llega y con qué. */
export async function trackView({ page, ref, theme, ms, ip, ua }: View): Promise<void> {
  if (isBot(ua)) return;
  await quiet("view", async () => {
    const { date, time } = toLimaParts(new Date());
    // Huella de un solo sentido que cambia cada día: no permite saber quién es ni seguirlo entre días.
    const visitor = createHash("sha256").update([await sessionSecret(), date, ip, ua].join("|")).digest("hex").slice(0, 16);
    const isNew = (await query(
      `INSERT INTO metric_visits (day, visitor)
       SELECT $1::date, $2::text WHERE (SELECT count(*) FROM metric_visits WHERE day = $1::date) < $3 ON CONFLICT DO NOTHING RETURNING visitor`,
      [date, visitor, MAX_VISITORS_PER_DAY],
    )).length > 0;
    const counters: Counter[] = [
      { name: "view", dim: page },
      { name: "hour", dim: String(Number(time.slice(0, 2))) },
    ];
    if (ms !== undefined && ms > 0 && ms < 60_000) counters.push({ name: "load", dim: page, total: Math.round(ms) });
    if (isNew) {
      counters.push({ name: "source", dim: sourceOf(ref, ua) }, { name: "device", dim: deviceOf(ua) });
      if (theme) counters.push({ name: "theme", dim: theme });
    }
    await bump(date, counters);
  });
}

// --- Organizadores activos -----------------------------------------------------------------------

const touched = { day: "", ids: new Set<string>() };

/** Anota que el organizador usó su panel hoy. Cada instancia escribe como mucho una vez al día por organizador. */
export async function touchOrganizer(id: string): Promise<void> {
  const day = toLimaParts(new Date()).date;
  if (touched.day !== day) {
    touched.day = day;
    touched.ids.clear();
  }
  if (touched.ids.has(id)) return;
  touched.ids.add(id);
  await quiet("organizer", async () => {
    try {
      await query(`INSERT INTO organizer_activity (day, organizer_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [day, id]);
    } catch (error) {
      touched.ids.delete(id);
      throw error;
    }
  });
}

// --- Errores -----------------------------------------------------------------------------------

/** Quita del mensaje todo lo que pueda identificar a alguien o cambiar de una vez a otra. */
export function cleanMessage(raw: string): string {
  const text = raw.slice(0, 1000);
  // El número de los errores de React dice cuál es: es lo único que se conserva.
  const react = text.match(/Minified React error #\d+/);
  if (react) return react[0];
  return (
    text
      .replace(/\s+/g, " ")
      .replace(/\b[a-z][a-z+.-]*:\/\/[^\s"'<>)]+/gi, "[url]")
      .replace(/[^\s@"'<>(]+@[^\s@"'<>)]*/g, "[correo]")
      .replace(/\/(e|t|p)\/[^\s"'/?]+/g, "/$1/[id]")
      .replace(/\?[\w.-]+=[^\s"']*/g, "")
      // Lo que va entre comillas después de «:» es un valor (de la base o de un JSON), no un nombre del código.
      .replace(/:\s*"[^"]*"?/g, ': "…"')
      .replace(/"[^"]*[^\w."$-][^"]*"/g, '"…"')
      .replace(/\b(?=[\w-]*\d)[0-9a-f]{8}-[0-9a-f-]{27}\b/gi, "[id]")
      .replace(/\b(?=[\w-]*\d)[\w-]{20,}\b/g, "[id]")
      .replace(/\b(?=[A-Z]*\d)[A-Z\d]{8,}\b/g, "[id]")
      .replace(/\d+/g, "#")
      .trim()
      .slice(0, 300) || "Error sin mensaje"
  );
}

/** Ruta sin parámetros y sin nada propio de un partido, un pago o una persona. */
export function cleanPath(raw: string): string {
  const segments = raw.slice(0, 500).split(/[?#]/)[0]!.split("/").filter(Boolean);
  const clean = segments.map((s, i) => (["e", "t", "p"].includes(segments[i - 1] ?? "") || !/^[a-z][a-z_-]{0,29}$/i.test(s) ? "[id]" : s));
  return `/${clean.join("/")}`.slice(0, 120);
}

/** Tope de escrituras por minuto e instancia: un error en bucle no llena la base. */
const MAX_ERRORS_PER_MINUTE = 60;
/** Tope de errores distintos: desde el navegador cualquiera puede inventar mensajes. */
const MAX_BROWSER_ERRORS = 500;
const recent = { SERVER: { count: 0, reset: 0 }, BROWSER: { count: 0, reset: 0 } };

/** Registra un error agrupado con los que son iguales. Sin datos personales. Nunca lanza. */
export async function recordError({ source, message, path }: { source: "SERVER" | "BROWSER"; message: string; path: string }): Promise<void> {
  const window = recent[source];
  const now = Date.now();
  if (window.reset < now) {
    window.count = 0;
    window.reset = now + 60_000;
  }
  if (++window.count > MAX_ERRORS_PER_MINUTE) return;
  await quiet("error", async () => {
    const text = cleanMessage(message);
    const route = cleanPath(path);
    const fingerprint = createHash("sha256").update([source, text, route].join("|")).digest("hex").slice(0, 16);
    await query(
      `INSERT INTO app_errors (fingerprint, source, message, path)
       SELECT $1::text, $2::text, $3::text, $4::text
        WHERE $2::text = 'SERVER' OR EXISTS (SELECT 1 FROM app_errors WHERE fingerprint = $1::text)
           OR (SELECT count(*) FROM app_errors WHERE source = 'BROWSER') < $5
       ON CONFLICT (fingerprint) DO UPDATE SET count = app_errors.count + 1, last_at = now(), resolved = false`,
      [fingerprint, source, text, route, MAX_BROWSER_ERRORS],
    );
  });
}
