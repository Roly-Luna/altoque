// Avisos del navegador a POST /api/m. Sin cookies ni localStorage, y nunca molestan: si fallan, no pasa nada.
import type { Beacon, Page } from "./metrics";
import type { ClientAction } from "@/server/metrics";

const PANEL: Record<string, Page> = {
  "/panel/eventos/nuevo": "crear_versus",
  "/panel/torneos/nuevo": "crear_torneo",
  "/panel/finanzas": "finanzas",
  "/panel/cobros": "cobros",
  "/panel/plan": "plan",
};
const FIRST_SEGMENT: Record<string, Page> = {
  "": "inicio", eventos: "buscar", e: "versus", t: "torneo", p: "pago", precios: "precios", ayuda: "ayuda", ingresar: "ingresar", panel: "panel",
};

/** Nombre de la página para las métricas; null en /admin, que no se mide. */
export function pageOf(pathname: string): Page | null {
  const path = pathname.replace(/\/+$/, "");
  const first = path.split("/")[1] ?? "";
  if (first === "admin") return null;
  return PANEL[path] ?? (Object.hasOwn(FIRST_SEGMENT, first) ? FIRST_SEGMENT[first]! : "otra");
}

/** Ruido que no es un error nuestro: extensiones, cortes de internet y avisos inofensivos del navegador. */
export function isNoise(name: string, message: string, where = ""): boolean {
  return (
    !message ||
    name === "AbortError" ||
    /^Script error\.?$|ResizeObserver loop|Failed to fetch|Load failed|NetworkError|network error|aborted|cancell?ed|NEXT_(REDIRECT|NOT_FOUND|HTTP_ERROR)|Sin conexión/i.test(message) ||
    /-extension:\/\//.test(`${message} ${where}`)
  );
}

/** Quien pidió no ser medido en su navegador no se mide. */
function allowed() {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  return !n.globalPrivacyControl && n.doNotTrack !== "1";
}

function send(beacon: Beacon) {
  try {
    // fetch y no sendBeacon: hace falta la cabecera x-altoque. keepalive: llega aunque se cambie de página.
    fetch("/api/m", {
      method: "POST",
      headers: { "x-altoque": "1", "Content-Type": "application/json" },
      body: JSON.stringify(beacon),
      credentials: "omit",
      keepalive: true,
      priority: "low",
    }).catch(() => {});
  } catch {
    /* medir nunca rompe la página */
  }
}

export function sendView(view: Omit<Extract<Beacon, { t: "view" }>, "t">) {
  if (allowed()) send({ t: "view", ...view });
}

/** Cuenta una acción de la persona. */
export function trackAction(action: ClientAction) {
  if (allowed() && pageOf(window.location.pathname)) send({ t: "action", action });
}

const MAX_ERRORS = 5;
const reported = new Set<string>();

/** Avisa de un error de la página: como mucho 5 distintos por carga. */
export function reportError(error: unknown, where = "") {
  const e = error as { name?: unknown; message?: unknown; stack?: unknown } | null | undefined;
  const message = (typeof e?.message === "string" ? e.message : String(error)).slice(0, 500);
  if (isNoise(String(e?.name ?? ""), message, `${where} ${String(e?.stack ?? "")}`)) return;
  if (reported.size >= MAX_ERRORS || reported.has(message)) return;
  reported.add(message);
  send({ t: "error", message, path: window.location.pathname.slice(0, 500) });
}
