"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { pageOf, reportError, sendView, trackAction } from "@/lib/beacon";
import type { ClientAction } from "@/server/metrics";

export { trackAction };

/** Espera a que la página termine de cargar y el navegador esté libre: medir no la hace más lenta. */
function whenIdle(fn: () => void) {
  const idle = () => (typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 300));
  if (document.readyState === "complete") idle();
  // setTimeout: loadEventEnd recién tiene valor cuando terminan los avisos de «load».
  else window.addEventListener("load", () => setTimeout(idle, 0), { once: true });
}

/** De dónde llega: utm_source, «de» (links que compartimos) o el dominio anterior. El propio sitio cuenta como directo. */
function referrer(): string | undefined {
  const params = new URLSearchParams(window.location.search);
  const utm = params.get("utm_source") ?? params.get("de");
  if (utm) return utm.slice(0, 100);
  try {
    const host = new URL(document.referrer).hostname;
    return host === window.location.hostname ? undefined : host.slice(0, 100);
  } catch {
    return undefined;
  }
}

function loadTime(): number | undefined {
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  return nav && nav.loadEventEnd > 0 ? Math.round(nav.loadEventEnd) : undefined;
}

/**
 * Cuenta visitas, toques y errores de forma anónima. Los links que se miden llevan data-track="acción":
 * así las páginas del servidor no necesitan volverse componentes del navegador.
 */
export function MetricsBeacon() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (last.current === pathname) return;
    const first = last.current === null;
    last.current = pathname;
    const page = pageOf(pathname);
    if (!page) return;
    const ref = first ? referrer() : undefined;
    whenIdle(() => {
      const theme = document.documentElement.dataset.theme === "dark" ? "oscuro" : "claro";
      sendView({ page, theme, ...(first ? { ref, ms: loadTime() } : {}) });
    });
  }, [pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const action = event.target instanceof Element && event.target.closest<HTMLElement>("[data-track]")?.dataset.track;
      if (action) trackAction(action as ClientAction);
    };
    const onError = (event: ErrorEvent) => reportError(event.error ?? event.message, event.filename);
    const onRejection = (event: PromiseRejectionEvent) => reportError(event.reason);
    document.addEventListener("click", onClick, true);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return null;
}
