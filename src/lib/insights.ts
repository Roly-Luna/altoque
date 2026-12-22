// Cuentas de /admin/metricas sin base de datos: comparaciones, embudos, periodos y CSV.
import { addDays, toLimaParts } from "./format";

export const PERIODS = [7, 30, 90] as const;
export type Days = (typeof PERIODS)[number];

/** ?dias= de la dirección. Cualquier otro valor cae en 30. */
export const parseDays = (value: unknown): Days => PERIODS.find((d) => String(d) === value) ?? 30;

/** Los últimos N días de Lima, contando hoy, y los N días anteriores. `to` no se incluye. */
export function insightRange(days: Days, now = new Date()) {
  const today = toLimaParts(now).date;
  const from = addDays(today, 1 - days);
  return { days, today, from, to: addDays(today, 1), previousFrom: addDays(from, -days) };
}

/** Cambio en % contra el periodo anterior, o null si antes hubo 0 (no hay con qué comparar). */
export const change = (now: number, before: number): number | null => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

/** Parte de un total en texto: nunca «0%» si hubo algo ni «100%» si faltó algo. null si no se puede calcular. */
export function percentText(part: number, total: number): string | null {
  if (total <= 0 || part < 0 || part > total) return null;
  const pct = Math.round((part / total) * 100);
  if (pct === 0 && part > 0) return "<1%";
  return `${pct === 100 && part < total ? 99 : pct}%`;
}

export interface FunnelStep {
  label: string;
  value: number;
  /** Del paso anterior, cuántos todavía pueden llegar a este (están en su prueba, esperan revisión): no son una pérdida. */
  waiting?: number;
  waitingText?: string;
}

/** Con menos gente que esto en un paso, una persona cambia todo: no se señala ninguna pérdida. */
export const MIN_SAMPLE = 5;

/**
 * Paso al que llega la menor parte del anterior. null si hay pocos datos o nadie se pierde.
 * El primero son vistas, no personas (alguien puede abrir la página diez veces): no se compara con él.
 */
export function worstStep(steps: FunnelStep[]): number | null {
  let worst: number | null = null;
  let lowest = 1;
  for (let i = 2; i < steps.length; i++) {
    const base = steps[i - 1]!.value - (steps[i]!.waiting ?? 0);
    const rate = steps[i]!.value / base;
    if (base >= MIN_SAMPLE && rate < lowest) {
      lowest = rate;
      worst = i;
    }
  }
  return worst;
}

/** Celda de CSV. Un texto que empieza como fórmula lleva ' delante: Excel no lo ejecuta. */
export function csvCell(value: string | number | null): string {
  if (value === null) return "";
  if (typeof value === "number") return String(value);
  const safe = /^\s*[=+\-@]|^[\t\r\n]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Con BOM: Excel muestra bien las tildes. */
export const toCsv = (rows: (string | number | null)[][]) => `\uFEFF${rows.map((r) => r.map(csvCell).join(",")).join("\r\n")}\r\n`;

/** 95 → "1 h 35 min". */
export function formatMinutes(minutes: number): string {
  if (minutes < 1) return "menos de 1 min";
  const total = Math.round(minutes);
  if (total < 60) return `${total} min`;
  if (total < 1440) return total % 60 ? `${Math.floor(total / 60)} h ${total % 60} min` : `${total / 60} h`;
  const hours = Math.round(total / 60);
  return `${Math.floor(hours / 24)} d${hours % 24 ? ` ${hours % 24} h` : ""}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  const mb = bytes / 1024 / 1024;
  return mb < 1024 ? `${mb.toFixed(mb < 10 ? 1 : 0)} MB` : `${(mb / 1024).toFixed(1)} GB`;
}
