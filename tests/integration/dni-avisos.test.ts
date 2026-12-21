import { beforeEach, describe, expect, it } from "vitest";
import { queryOne } from "@/server/db";
import { confirmDni, lookupDni } from "@/server/dni";
import { createEvent } from "@/server/events";
import { testOutbox } from "@/server/mail";
import { notifyPaymentReviewed, notifyPaymentSubmitted, notifyPlanPayment } from "@/server/notify";
import { submitPlanPayment, updateSettings } from "@/server/plans";
import { listRegistrations, reviewPayment } from "@/server/registrations";
import { futureInput, JPEG, makeEvent, makeOrganizer, nextDni, pay, registration } from "../support/factories";

const ORIGIN = "http://localhost:3000";

describe("DNI de la organizadora", () => {
  it("sin DNI no se pueden crear eventos", async () => {
    const o = await makeOrganizer({ dni: null });
    await expect(createEvent(o, futureInput())).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("se registra en dos pasos y queda guardado", async () => {
    const o = await makeOrganizer({ dni: null });
    const dni = nextDni();
    const found = await lookupDni(o, { dni });
    expect(found).toMatchObject({ dni, name: null });
    await confirmDni(o, { token: found.token });
    expect(await queryOne(`SELECT dni FROM organizers WHERE id = $1`, [o.id])).toEqual({ dni });
  });

  it("un DNI solo puede tener una cuenta", async () => {
    const first = await makeOrganizer();
    const second = await makeOrganizer({ dni: null });
    await expect(lookupDni(second, { dni: first.dni })).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("rechaza formatos inválidos y tokens de otra cuenta", async () => {
    const a = await makeOrganizer({ dni: null });
    const b = await makeOrganizer({ dni: null });
    await expect(lookupDni(a, { dni: "1234" })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    const found = await lookupDni(a, { dni: nextDni() });
    await expect(confirmDni(b, { token: found.token })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("si dos cuentas confirman el mismo DNI, solo la primera lo logra", async () => {
    const a = await makeOrganizer({ dni: null });
    const b = await makeOrganizer({ dni: null });
    const dni = nextDni();
    const [ta, tb] = [await lookupDni(a, { dni }), await lookupDni(b, { dni })];
    await confirmDni(a, { token: ta.token });
    await expect(confirmDni(b, { token: tb.token })).rejects.toMatchObject({ code: "CONFLICT" });
  });
});

describe("avisos por correo", () => {
  beforeEach(() => void testOutbox().splice(0));

  it("al pagar avisa a quien organiza y al jugador que dejó su correo", async () => {
    const { event } = await makeEvent();
    const { code } = await pay(event.slug, { email: "Jugador@Correo.com", phone: "912 345 678" });
    const row = await registration(code);
    expect(row).toMatchObject({ email: "jugador@correo.com", phone: "912345678" });
    expect(await notifyPaymentSubmitted(code, ORIGIN)).toBe(2);
    const [toOrganizer, toPlayer] = testOutbox();
    expect(toOrganizer!.subject).toContain("Nuevo pago por validar");
    expect(toOrganizer!.action!.url).toBe(`${ORIGIN}/panel/eventos/${event.id}`);
    expect(toPlayer).toMatchObject({ to: "jugador@correo.com", action: { url: `${ORIGIN}/p/${code}` } });
  });

  it("sin correo del jugador solo avisa a quien organiza", async () => {
    const { event } = await makeEvent();
    const { code } = await pay(event.slug);
    expect(await notifyPaymentSubmitted(code, ORIGIN)).toBe(1);
  });

  it("al aprobar avisa al jugador", async () => {
    const { organizer, event } = await makeEvent();
    await pay(event.slug, { email: "j@correo.com" });
    const [r] = await listRegistrations(organizer.id, event.id);
    await reviewPayment(organizer.id, r!.id, { decision: "approve" });
    expect(await notifyPaymentReviewed(r!.id, ORIGIN)).toBe(1);
    expect(testOutbox()[0]!.subject).toContain("Ya estás en la lista");
  });

  it("el pago de un plan avisa a la cuenta de la empresa", async () => {
    process.env.OWNER_EMAILS = "dueno@altoque.pe";
    try {
      await updateSettings({ holderName: "Al Toque", yapePhone: "999888777", plinPhone: "", priceMonth: "29", priceEvent: "6", priceTournament: "19" });
      const o = await makeOrganizer();
      const p = await submitPlanPayment(o, { plan: "EVENT", method: "YAPE", operationNumber: "880001", receiptAmountCents: 600 }, JPEG);
      expect(await notifyPlanPayment(p!.id, ORIGIN)).toBe(1);
      expect(testOutbox()[0]).toMatchObject({ to: "dueno@altoque.pe", action: { url: `${ORIGIN}/admin` } });
    } finally {
      process.env.OWNER_EMAILS = "";
    }
  });

  it("rechaza un WhatsApp o correo mal escrito", async () => {
    const { event } = await makeEvent();
    await expect(pay(event.slug, { phone: "12345" })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(pay(event.slug, { email: "no-es-correo" })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});
