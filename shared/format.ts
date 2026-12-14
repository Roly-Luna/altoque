// Utilidades de formato isomórficas (servidor y navegador).
// Moneda: soles (PEN). Zona horaria: America/Lima (UTC-5, sin horario de verano).

export const APP_TIME_ZONE = "America/Lima";
export const LIMA_UTC_OFFSET = "-05:00";
export const IGV_RATE_BPS = 1800; // 18 %

const currencyFormatter = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  minimumFractionDigits: 2,
});

/** 1180 -> "S/ 11.80" */
export function formatMoney(cents: number): string {
  return currencyFormatter.format(cents / 100).replace(/\s/g, " ");
}

/** "11.80" -> 1180. Devuelve NaN si el texto no es un monto válido. */
export function parseMoneyToCents(value: string | number): number {
  const text = String(value).trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return Number.NaN;
  const [soles, decimals = ""] = text.split(".");
  return Number(soles) * 100 + Number(decimals.padEnd(2, "0"));
}

/** 1180 -> "11.80" (para inputs). */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** Calcula IGV sobre un subtotal en céntimos (redondeo al céntimo). */
export function computeIgv(subtotalCents: number, rateBps = IGV_RATE_BPS) {
  const igvCents = Math.round((subtotalCents * rateBps) / 10_000);
  return { subtotalCents, igvCents, totalCents: subtotalCents + igvCents };
}

const dateFormatter = new Intl.DateTimeFormat("es-PE", {
  timeZone: APP_TIME_ZONE,
  weekday: "short",
  day: "2-digit",
  month: "short",
  year: "numeric",
});
const longDateFormatter = new Intl.DateTimeFormat("es-PE", {
  timeZone: APP_TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
});
const timeFormatter = new Intl.DateTimeFormat("es-PE", {
  timeZone: APP_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const dateTimeFormatter = new Intl.DateTimeFormat("es-PE", {
  timeZone: APP_TIME_ZONE,
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const toDate = (value: Date | string) => (value instanceof Date ? value : new Date(value));

export const formatDate = (value: Date | string) => dateFormatter.format(toDate(value));
export const formatLongDate = (value: Date | string) => longDateFormatter.format(toDate(value));
export const formatTime = (value: Date | string) => timeFormatter.format(toDate(value));
export const formatDateTime = (value: Date | string) => dateTimeFormatter.format(toDate(value));

export function formatTimeRange(start: Date | string, end: Date | string) {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

/** Combina "2026-12-20" + "20:00" en un instante en hora de Lima. */
export function limaDateTime(date: string, time: string): Date {
  return new Date(`${date}T${time}:00${LIMA_UTC_OFFSET}`);
}

/** Descompone un instante en fecha y hora locales de Lima (para formularios). */
export function toLimaParts(value: Date | string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(toDate(value));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${hour}:${get("minute")}` };
}

/** Clave de mes "2026-12" en hora de Lima. */
export function limaMonthKey(value: Date | string): string {
  return toLimaParts(value).date.slice(0, 7);
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}
