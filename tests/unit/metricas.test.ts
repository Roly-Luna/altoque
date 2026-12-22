import { describe, expect, it } from "vitest";
import { isNoise, pageOf } from "@/lib/beacon";
import { beaconSchema, cleanMessage, cleanPath, deviceOf, isBot, sourceOf } from "@/server/metrics";

const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

describe("métricas", () => {
  it("nombra cada página y no mide /admin", () => {
    expect(["/", "/eventos", "/e/algo-x1", "/t/copa", "/p/ABC", "/panel", "/panel/eventos/nuevo", "/panel/eventos/123", "/panel/plan", "/terminos"].map(pageOf)).toEqual([
      "inicio", "buscar", "versus", "torneo", "pago", "panel", "crear_versus", "panel", "plan", "otra",
    ]);
    expect(pageOf("/admin")).toBeNull();
    expect(pageOf("/admin/metricas")).toBeNull();
  });

  it("reconoce de dónde llega", () => {
    const from = (ref?: string, ua = ANDROID) => sourceOf(ref, ua);
    expect(from()).toBe("directo");
    expect(from("api.whatsapp.com")).toBe("whatsapp");
    expect(from("l.instagram.com")).toBe("instagram");
    expect(from("ig")).toBe("instagram");
    expect(from("lm.facebook.com")).toBe("facebook");
    expect(from("www.tiktok.com")).toBe("tiktok");
    expect(from("www.google.com.pe")).toBe("google");
    expect(from("accounts.google.com")).toBe("directo");
    expect(from("ejemplo.pe")).toBe("otro");
    expect(from(undefined, `${ANDROID} Instagram 300.0`)).toBe("instagram");
  });

  it("reconoce el equipo y los bots", () => {
    expect(deviceOf(ANDROID)).toBe("celular");
    expect(deviceOf(DESKTOP)).toBe("computadora");
    expect(deviceOf("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)")).toBe("tablet");
    for (const ua of ["", "Mozilla/5.0 (compatible; Googlebot/2.1)", "WhatsApp/2.23.20.0", "facebookexternalhit/1.1", "meta-externalagent/1.1", "facebookcatalog/1.0", "curl/8.4.0"]) expect(isBot(ua)).toBe(true);
    expect(isBot(ANDROID)).toBe(false);
    expect(isBot(ANDROID.replace("SM-A546E", "CUBOT P80"))).toBe(false);
  });

  it("solo acepta valores de la lista", () => {
    const ok = (b: unknown) => beaconSchema.safeParse(b).success;
    expect(ok({ t: "view", page: "inicio" })).toBe(true);
    expect(ok({ t: "view", page: "inventada" })).toBe(false);
    expect(ok({ t: "action", action: "compartir" })).toBe(true);
    for (const action of ["registro", "versus_creado", "pago_aprobado", "sorteo", "plan_enviado", "x"]) expect(ok({ t: "action", action })).toBe(false);
    // Un dato secundario raro no pierde la visita.
    expect(beaconSchema.parse({ t: "view", page: "inicio", theme: "rosado", ms: "a" })).toMatchObject({ page: "inicio" });
  });

  it("limpia los errores de datos personales", () => {
    const dirty = 'Falló ana.perez@gmail.com 987654321 en https://altoque.pe/p/ABCDEFGHJK?token=x1 y /p/ABCDEFGHJK id 3f2b8c1e-1111-4222-8333-444455556666: "Carlos Ramírez"';
    const clean = cleanMessage(dirty);
    for (const secret of ["ana", "gmail", "987", "ABCDEFGHJK", "3f2b", "Carlos", "token"]) expect(clean).not.toContain(secret);
    expect(cleanMessage('duplicate key value violates unique constraint "registrations_operation_unique"')).toContain("registrations_operation_unique");
    expect(cleanMessage("Minified React error #418; visit https://react.dev/errors/418")).toBe("Minified React error #418");
    expect(cleanMessage("x ".repeat(5000)).length).toBeLessThanOrEqual(300);
    expect(cleanPath("/p/ABCDEFGHJK?email=a@b.pe#x")).toBe("/p/[id]");
    expect(cleanPath("/api/e/pichanga-de-carlos/pagos")).toBe("/api/e/[id]/pagos");
    expect(cleanPath("/panel/eventos/3f2b8c1e-1111-4222-8333-444455556666/editar")).toBe("/panel/eventos/[id]/editar");
  });

  it("ignora el ruido del navegador", () => {
    expect(isNoise("Error", "Script error.")).toBe(true);
    expect(isNoise("Error", "ResizeObserver loop completed with undelivered notifications.")).toBe(true);
    expect(isNoise("AbortError", "The user aborted a request.")).toBe(true);
    expect(isNoise("TypeError", "x is undefined", "chrome-extension://abc/content.js")).toBe(true);
    expect(isNoise("TypeError", "Cannot read properties of undefined (reading 'name')")).toBe(false);
  });
});
