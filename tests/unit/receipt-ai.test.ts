import { afterEach, describe, expect, it, vi } from "vitest";
import { amountToCents, paidAtFrom, readingFromModel, readReceiptWithAI, signReading, verifiedReading } from "@/server/receipt-ai";

process.env.AUTH_SECRET = "test_secret_test_secret_test_secret_123";
const image = { buffer: Buffer.from("imagen-de-prueba"), mime: "image/jpeg" };

describe("lectura de capturas con IA", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.ADAPTION_API_KEY;
  });

  it("normaliza la respuesta del modelo", () => {
    expect(readingFromModel({ amount_pen: "17.00", transaction_code: "784.444.048.0173", date: "2026-12-19", time: "04:28 PM" })).toEqual({
      operationNumber: "7844440480173",
      amountCents: 1700,
      date: "2026-12-19",
      time: "04:28 PM",
    });
    expect(readingFromModel({ amount_pen: 34, transaction_code: "F8E2E61CB89D" })).toMatchObject({ operationNumber: "F8E2E61CB89D", amountCents: 3400 });
    expect(readingFromModel({ amount_pen: null, transaction_code: "ABC", date: "19 dic" })).toEqual({ operationNumber: null, amountCents: null, date: null, time: null });
    expect(amountToCents("S/ 1,200.50")).toBe(120050);
  });

  it("sin clave no llama a nadie", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await readReceiptWithAI(image)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("si un modelo falla, prueba el siguiente y acepta JSON dentro de ```json", async () => {
    process.env.ADAPTION_API_KEY = "pt_test";
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("error", { status: 500 }))
      .mockResolvedValueOnce(Response.json({ output_text: '```json\n{"amount_pen": "17.00", "transaction_code": "03378963", "found": true}\n```' }));
    vi.stubGlobal("fetch", fetch);
    expect(await readReceiptWithAI(image)).toMatchObject({ operationNumber: "03378963", amountCents: 1700 });
    expect(fetch).toHaveBeenCalledTimes(2);
    const [url, init] = fetch.mock.calls[1]!;
    expect(url).toBe("https://api.prod.adaptionlabs.ai/api/v1/responses");
    expect(init.headers.Authorization).toBe("Bearer pt_test");
    expect(JSON.parse(init.body).model).toBe("gemma-4-31b-it");
  });

  it("la lectura firmada solo vale para la misma imagen y el mismo versus", async () => {
    const token = await signReading("pichanga", image.buffer, { operationNumber: "123456", amountCents: 1700, date: null, time: null });
    expect(await verifiedReading(token, "pichanga", image.buffer)).toEqual({ operationNumber: "123456", amountCents: 1700, paidAt: null });
    expect(await verifiedReading(token, "otra", image.buffer)).toBeNull();
    expect(await verifiedReading(token, "pichanga", Buffer.from("otra imagen"))).toBeNull();
    expect(await verifiedReading(token + "x", "pichanga", image.buffer)).toBeNull();
  });

  it("convierte la fecha y hora de la captura a hora de Lima, y descarta fechas imposibles", () => {
    const now = new Date("2026-12-21T17:00:00Z");
    expect(paidAtFrom("2026-12-21", "11:55 AM", now)?.toISOString()).toBe("2026-12-21T16:55:00.000Z");
    expect(paidAtFrom("2026-12-20", "12:32 PM", now)?.toISOString()).toBe("2026-12-20T17:32:00.000Z");
    expect(paidAtFrom("2026-12-20", "12:05 AM", now)?.toISOString()).toBe("2026-12-20T05:05:00.000Z");
    expect(paidAtFrom("2026-12-25", "08:00 PM", now)).toBeNull();
    // Una captura de hace años conserva su fecha, para poder advertirla.
    expect(paidAtFrom("2020-01-01", null, now)?.toISOString()).toBe("2020-01-01T17:00:00.000Z");
    expect(paidAtFrom("2010-01-01", null, now)).toBeNull();
    expect(paidAtFrom(null, "11:55 AM", now)).toBeNull();
  });

  it("la lectura firmada incluye la fecha del pago", async () => {
    const date = new Date().toISOString().slice(0, 10);
    const token = await signReading("pichanga", image.buffer, { operationNumber: "123456", amountCents: 1700, date, time: "12:00 AM" });
    expect((await verifiedReading(token, "pichanga", image.buffer))?.paidAt).toBeInstanceOf(Date);
  });
});
