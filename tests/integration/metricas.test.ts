import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/m/route";
import { query, queryOne } from "@/server/db";
import { createEvent } from "@/server/events";
import { errorResponse } from "@/server/http";
import { recordError, touchOrganizer, trackAction, trackView } from "@/server/metrics";
import { reviewPayment } from "@/server/registrations";
import { futureInput, makeEvent, makeOrganizer, pay, registration } from "../support/factories";

const UA = "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";

const beacon = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new NextRequest("http://localhost:3000/api/m", {
      method: "POST",
      headers: { "x-altoque": "1", "user-agent": UA, "x-forwarded-for": "190.1.2.3", "content-type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({}) },
  );

const counts = async () =>
  Object.fromEntries((await query<{ k: string; count: number }>(`SELECT name || ':' || dim AS k, count FROM metric_counts WHERE name <> 'hour'`)).map((r) => [r.k, r.count]));

beforeEach(async () => {
  await query(`TRUNCATE metric_counts, metric_visits, app_errors`);
});

describe("visitas", () => {
  it("la primera del día cuenta origen, equipo y tema; la repetida solo la vista", async () => {
    const first = await beacon({ t: "view", page: "inicio", ref: "l.instagram.com", theme: "oscuro", ms: 1200 });
    expect(first.status).toBe(204);
    await beacon({ t: "view", page: "versus", ref: "google.com", theme: "claro" });
    expect(await counts()).toEqual({ "view:inicio": 1, "view:versus": 1, "load:inicio": 1, "source:instagram": 1, "device:celular": 1, "theme:oscuro": 1 });
    expect(await queryOne(`SELECT total FROM metric_counts WHERE name = 'load'`)).toEqual({ total: 1200 });
    expect(await queryOne(`SELECT sum(count)::int AS n FROM metric_counts WHERE name = 'hour'`)).toEqual({ n: 2 });
    const visits = await query<{ visitor: string }>(`SELECT visitor FROM metric_visits`);
    expect(visits).toHaveLength(1);
    expect(visits[0]!.visitor).toMatch(/^[0-9a-f]{16}$/);
  });

  it("otra persona es otra visita y un tiempo de carga imposible no se promedia", async () => {
    await trackView({ page: "inicio", ip: "1.1.1.1", ua: UA, ms: 90_000 });
    await trackView({ page: "inicio", ip: "2.2.2.2", ua: UA, ms: 0 });
    expect(await counts()).toEqual({ "view:inicio": 2, "source:directo": 2, "device:celular": 2 });
  });

  it("aguanta muchas visitas a la vez", async () => {
    await Promise.all(Array.from({ length: 30 }, (_, i) => trackView({ page: i % 2 ? "inicio" : "buscar", theme: "claro", ip: `9.9.9.${i}`, ua: UA })));
    expect(await counts()).toMatchObject({ "view:inicio": 15, "view:buscar": 15, "device:celular": 30 });
  });

  it("no cuenta bots, valores fuera de la lista, acciones del servidor ni cuerpos enormes", async () => {
    const answers = [
      await beacon({ t: "view", page: "inicio" }, { "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" }),
      await beacon({ t: "view", page: "inventada" }),
      await beacon({ t: "action", action: "pago_aprobado" }),
      await beacon({ t: "action", action: "registro" }),
      await beacon({ t: "error", message: "x".repeat(9000), path: "/" }),
      await beacon("esto no es json"),
    ];
    expect(answers.map((r) => r.status)).toEqual(Array(6).fill(204));
    expect(await counts()).toEqual({});
    expect(await query(`SELECT 1 FROM app_errors`)).toHaveLength(0);
  });

  it("exige la cabecera de la app y cuenta las acciones del navegador", async () => {
    expect((await beacon({ t: "action", action: "compartir" }, { "x-altoque": "" })).status).toBe(403);
    await beacon({ t: "action", action: "compartir" });
    expect(await counts()).toEqual({ "action:compartir": 1 });
  });
});

describe("acciones del servidor", () => {
  it("cuenta cuenta nueva, versus, pago enviado y pago aprobado", async () => {
    const { organizer, event } = await makeEvent();
    const { code } = await pay(event.slug);
    await reviewPayment(organizer.id, (await registration(code))!.id as string, { decision: "approve" });
    expect(await counts()).toEqual({ "action:registro": 1, "action:versus_creado": 1, "action:pago_enviado": 1, "action:pago_aprobado": 1 });
  });

  it("si las métricas fallan, igual se crea el versus", async () => {
    const organizer = await makeOrganizer();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await query(`ALTER TABLE metric_counts RENAME TO metric_counts_off`);
    try {
      const event = await createEvent(organizer, futureInput());
      expect(await queryOne(`SELECT id FROM events WHERE id = $1`, [event.id])).toEqual({ id: event.id });
      await expect(trackAction("sorteo")).resolves.toBeUndefined();
      expect(warn).toHaveBeenCalled();
    } finally {
      await query(`ALTER TABLE metric_counts_off RENAME TO metric_counts`);
      warn.mockRestore();
    }
  });

  it("anota el día activo del organizador una sola vez", async () => {
    const { id } = await makeOrganizer();
    await Promise.all([touchOrganizer(id), touchOrganizer(id)]);
    await touchOrganizer(id);
    expect(await query(`SELECT 1 FROM organizer_activity WHERE organizer_id = $1`, [id])).toHaveLength(1);
  });
});

describe("errores", () => {
  const all = () => query<{ source: string; message: string; path: string; count: number; resolved: boolean }>(`SELECT source, message, path, count, resolved FROM app_errors ORDER BY source`);

  it("agrupa los iguales sin guardar datos personales y reabre los resueltos", async () => {
    await beacon({ t: "error", message: "No existe el pago 123 de ana@gmail.com", path: "/p/ABCDEFGHJ2?x=ana" });
    await query(`UPDATE app_errors SET resolved = true`);
    await beacon({ t: "error", message: "No existe el pago 98765 de luis@hotmail.com", path: "/p/ZZZZZZZZZ9" });
    expect(await all()).toEqual([{ source: "BROWSER", message: "No existe el pago # de [correo]", path: "/p/[id]", count: 2, resolved: false }]);
  });

  it("registra los errores no controlados de la API y no los esperados", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(errorResponse(new Error("conexión perdida 5432"), "/api/e/mi-versus/pagos").status).toBe(500);
    await vi.waitFor(async () => expect(await all()).toEqual([{ source: "SERVER", message: "conexión perdida #", path: "/api/e/[id]/pagos", count: 1, resolved: false }]));
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  // Va al final: agota el tope por minuto de esta instancia.
  it("un error en bucle no inunda la base", async () => {
    for (let i = 0; i < 100; i++) await recordError({ source: "SERVER", message: "bucle", path: "/" });
    const [row] = await all();
    expect(row!.count).toBeLessThanOrEqual(60);
  });
});
