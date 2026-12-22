import { clientIp, publicRoute, rateLimit } from "@/server/http";
import { maybeCleanup } from "@/server/cleanup";
import { afterResponse, beaconSchema, isBot, recordError, trackAction, trackView } from "@/server/metrics";

const MAX_BYTES = 4096;

/** Avisos del navegador (visitas, acciones y errores). Responde 204 al instante: lo que no sirve se descarta sin más. */
export const POST = publicRoute(async ({ req }) => {
  const done = new Response(null, { status: 204 });
  const ip = clientIp(req);
  const ua = (req.headers.get("user-agent") ?? "").slice(0, 400);
  if (isBot(ua) || Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return done;

  let body: unknown;
  try {
    // Holgado: en datos móviles muchas personas comparten la misma IP.
    rateLimit(`m:${ip}`, 240, 60_000);
    const text = await req.text();
    if (text.length > MAX_BYTES) return done;
    body = JSON.parse(text);
  } catch {
    return done;
  }
  const parsed = beaconSchema.safeParse(body);
  if (!parsed.success) return done;
  const beacon = parsed.data;

  await afterResponse(async () => {
    if (beacon.t === "view") await trackView({ ...beacon, ip, ua });
    else if (beacon.t === "action") await trackAction(beacon.action);
    else await recordError({ source: "BROWSER", message: beacon.message, path: beacon.path });
    await maybeCleanup();
  });
  return done;
});
