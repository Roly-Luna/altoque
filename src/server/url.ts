import "server-only";
import { headers } from "next/headers";
import { env } from "./env";

/** Origen público: APP_URL (o la URL de Amplify) y, si no hay, el host de la petición. */
export function originFrom(h: Pick<Headers, "get">): string {
  const base = env().APP_URL;
  if (base) return base;
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000").split(",")[0]!.trim();
  const local = host.startsWith("localhost") || host.startsWith("127.");
  const proto = h.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? (local ? "http" : "https");
  return `${proto}://${host}`;
}

/** URL absoluta para compartir (WhatsApp, copiar). */
export async function absoluteUrl(path: string): Promise<string> {
  return `${originFrom(await headers())}${path}`;
}
