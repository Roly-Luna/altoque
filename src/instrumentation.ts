import type { Instrumentation } from "next";

/** Errores al mostrar una página en el servidor. Los de /api los registra errorResponse. */
export const onRequestError: Instrumentation.onRequestError = async (error, request) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const e = error as { digest?: unknown; name?: unknown; message?: unknown } | null;
  // redirect(), notFound() y similares no son errores; tampoco que la persona cierre la página a medio cargar.
  if (typeof e?.digest === "string" && /^(NEXT_|DYNAMIC_SERVER_USAGE|BAILOUT_)/.test(e.digest)) return;
  if (e?.name === "AbortError" || e?.name === "ResponseAborted") return;
  const message = typeof e?.message === "string" ? e.message : String(error);
  const { cleanPath, recordError } = await import("@/server/metrics");
  console.error(JSON.stringify({ level: "error", message: "page.unhandled", path: cleanPath(request.path), error: message }));
  await recordError({ source: "SERVER", message, path: request.path });
};
