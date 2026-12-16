import { describe, expect, it } from "vitest";
import { checkoutSchema, eventSchema, googleMapsUrl, profileSchema, reviewSchema } from "@/lib/validators";

const base = { fullName: "Carlos Ramírez", docType: "DNI", docNumber: "71234567", spots: 1, guests: [], method: "YAPE", securityCode: "012", operationNumber: "01234567", receiptAmountCents: 1500, acceptTerms: true };

describe("checkoutSchema", () => {
  it("acepta un pago válido", () => {
    expect(checkoutSchema.safeParse(base).success).toBe(true);
    expect(checkoutSchema.safeParse({ ...base, securityCode: null }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, method: "PLIN", securityCode: null }).success).toBe(true);
  });
  it("valida el documento según su tipo", () => {
    expect(checkoutSchema.safeParse({ ...base, docNumber: "1234" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, docType: "CE", docNumber: "001234567" }).success).toBe(true);
    expect(checkoutSchema.safeParse({ ...base, docType: "PASAPORTE", docNumber: "ab12345" }).success).toBe(true);
  });
  it("exige aceptar términos y un número de operación", () => {
    expect(checkoutSchema.safeParse({ ...base, acceptTerms: false }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, operationNumber: "12" }).success).toBe(false);
  });
  it("limita los cupos de 1 a 10", () => {
    expect(checkoutSchema.safeParse({ ...base, spots: 0 }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, spots: 11 }).success).toBe(false);
  });
});

describe("otros esquemas", () => {
  it("evento: precio mínimo y horas distintas", () => {
    const ev = { name: "Pichanga", venue: "Cancha", date: "2026-12-20", startTime: "20:00", endTime: "21:00", price: "15", capacity: 14 };
    expect(eventSchema.safeParse(ev).success).toBe(true);
    expect(eventSchema.safeParse({ ...ev, price: "0.5" }).success).toBe(false);
    expect(eventSchema.safeParse({ ...ev, endTime: "20:00" }).success).toBe(false);
  });
  it("perfil: al menos Yape o Plin", () => {
    expect(profileSchema.safeParse({ name: "Ana", holderName: "Ana P." }).success).toBe(false);
    expect(profileSchema.safeParse({ name: "Ana", holderName: "Ana P.", yapePhone: "987 654 321" }).success).toBe(true);
  });
  it("rechazo exige motivo", () => {
    expect(reviewSchema.safeParse({ decision: "reject" }).success).toBe(false);
    expect(reviewSchema.safeParse({ decision: "approve" }).success).toBe(true);
  });
});

describe("googleMapsUrl", () => {
  it("acepta links de Google Maps, incluso dentro de un texto compartido", () => {
    expect(googleMapsUrl("La Bombonera https://maps.app.goo.gl/AbC123")).toBe("https://maps.app.goo.gl/AbC123");
    expect(googleMapsUrl("https://www.google.com.pe/maps/place/x")).toContain("/maps/place/x");
  });
  it("rechaza otros sitios y esquemas", () => {
    for (const bad of ["https://evil.com/maps", "https://google.com.evil.com/maps", "https://www.google.com/search?q=x", "javascript:alert(1)", "hola"]) {
      expect(googleMapsUrl(bad)).toBeNull();
    }
  });
  it("campo y cancha guardan solo el identificador", () => {
    const ev = { name: "Pichanga", venue: "Local", date: "2026-12-20", startTime: "20:00", endTime: "21:00", price: "15", capacity: 14 };
    expect(eventSchema.parse({ ...ev, fieldLabel: "Campo 2", courtLabel: "4" })).toMatchObject({ fieldLabel: "2", courtLabel: "4" });
  });
});
