// Formato compartido (servidor y navegador). Moneda PEN, hora de Lima (UTC-5, sin horario de verano).

export const TIME_ZONE = "America/Lima";
const LIMA_OFFSET = "-05:00";

const money = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", minimumFractionDigits: 2 });

/** 1500 → "S/ 15.00" */
export function formatMoney(cents: number): string {
  return money.format(cents / 100).replace(/\s/g, " ");
}

/** "15", "15.5", "15,50" → 1550. NaN si no es un monto válido. */
export function parseMoneyToCents(value: string): number {
  const text = value.trim().replace(",", ".");
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(text)) return Number.NaN;
  const [soles, decimals = ""] = text.split(".");
  return Number(soles) * 100 + Number(decimals.padEnd(2, "0"));
}

export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** "2026-12-20" + "20:00" → instante en hora de Lima. */
export function limaDateTime(date: string, time: string): Date {
  return new Date(`${date}T${time}:00${LIMA_OFFSET}`);
}

/** Instante → { date: "2026-12-20", time: "20:00" } en hora de Lima. */
export function toLimaParts(value: Date | string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(value));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${hour}:${get("minute")}` };
}

const dayFormat = new Intl.DateTimeFormat("es-PE", { timeZone: TIME_ZONE, weekday: "long", day: "numeric", month: "long" });
const shortDay = new Intl.DateTimeFormat("es-PE", { timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short" });
const timeFormat = new Intl.DateTimeFormat("es-PE", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false });

export const formatDay = (d: Date | string) => capitalize(dayFormat.format(new Date(d)));
export const formatShortDay = (d: Date | string) => capitalize(shortDay.format(new Date(d)).replace(/\./g, ""));
export const formatTime = (d: Date | string) => timeFormat.format(new Date(d));
function clock(value: Date | string) {
  const { time } = toLimaParts(new Date(value));
  const hour = Number(time.slice(0, 2));
  const minutes = time.slice(3);
  return `${hour % 12 || 12}${minutes === "00" ? "" : `:${minutes}`} ${hour < 12 ? "am" : "pm"}`;
}

export const formatTimeRange = (a: Date | string, b: Date | string) => `${clock(a)} – ${clock(b)}`;

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Para "reutilizar evento": la misma hora en el próximo día con el mismo día de la semana
 * que todavía no haya pasado (normalmente, una semana después).
 */
export function nextWeeklyDate(startsAt: Date | string, now = new Date()): string {
  const week = 7 * 24 * 60 * 60 * 1000;
  let next = new Date(startsAt).getTime() + week;
  while (next <= now.getTime()) next += week;
  return toLimaParts(new Date(next)).date;
}

/** "987654321" → "987 654 321" */
export function formatPhone(phone: string): string {
  return phone.replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3");
}

/** Nombres de los invitados: si no se escribe un nombre, queda "Invitado N". */
export function guestNames(raw: readonly string[], spots: number): string[] {
  return Array.from({ length: Math.max(spots - 1, 0) }, (_, i) => {
    const name = (raw[i] ?? "").trim().replace(/\s+/g, " ");
    return name || `Invitado ${i + 1}`;
  });
}

/** ("2", "4") → "Campo 2, Cancha 4" */
export function formatCourt(field: string | null, court: string | null): string {
  return [field && `Campo ${field}`, court && `Cancha ${court}`].filter(Boolean).join(", ");
}

/** Link de Google Maps: el que pegó quien organiza o, si no hay, una búsqueda por nombre y dirección. */
export function mapsLink(place: { maps_url: string | null; venue: string; address: string | null; district: string | null }): string {
  if (place.maps_url) return place.maps_url;
  const search = [place.venue, place.address, place.district].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(search)}`;
}

/** Suma días a una fecha "YYYY-MM-DD". */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Inicio y fin en hora de Lima. Si el fin es menor que el inicio (22:00 a 00:00), termina al día siguiente.
 */
export function toTimes(date: string, startTime: string, endTime: string) {
  const startsAt = limaDateTime(date, startTime);
  let endsAt = limaDateTime(date, endTime);
  if (endsAt <= startsAt) endsAt = new Date(endsAt.getTime() + 86_400_000);
  return { startsAt, endsAt };
}

export const minutesBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 60_000);
