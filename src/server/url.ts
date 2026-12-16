import "server-only";
import { headers } from "next/headers";
import { env } from "./env";

/** URL absoluta para compartir (WhatsApp, copiar). Usa APP_URL o el host de la petición. */
export async function absoluteUrl(path: string): Promise<string> {
  const base = env().APP_URL;
  if (base) return new URL(path, base).toString();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}${path}`;
}
