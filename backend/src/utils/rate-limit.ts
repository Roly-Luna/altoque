// Limitador en memoria (ventana fija). Suficiente para un monolito de una sola
// instancia; para varias instancias se reemplazaría por una tabla o Redis.
import { AppError } from "./errors";

const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  if (process.env.NODE_ENV === "test") return;
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 10_000) {
      for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
    }
    return;
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    throw new AppError("RATE_LIMITED", "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.");
  }
}
