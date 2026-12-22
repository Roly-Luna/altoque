import { beforeEach, describe, expect, it } from "vitest";
import { query } from "@/server/db";
import { createEvent } from "@/server/events";
import { testOutbox } from "@/server/mail";
import { notifyPaymentReviewed, notifyPaymentSubmitted, notifyPlanPayment } from "@/server/notify";
import { submitPlanPayment, updateSettings } from "@/server/plans";
import { listRegistrations, reviewPayment } from "@/server/registrations";
import { futureInput, JPEG, makeEvent, makeOrganizer, pay, payment, registration } from "../support/factories";
import { submitPayment } from "@/server/registrations";

const ORIGIN = "http://localhost:3000";

describe("pagos repetidos", () => {
  it("avisa si ya hay alguien con el mismo nombre y deja seguir si es otra persona", async () => {
    const { event } = await makeEvent();
    await pay(event.slug, { fullName: "Amos Luna" });
    await expect(pay(event.slug, { fullName: "amos  LUNA" })).rejects.toMatchObject({ code: "DUPLICATE_NAME" });
    await expect(pay(event.slug, { fullName: "Ámos Luna" })).rejects.toMatchObject({ code: "DUPLICATE_NAME" });
    await expect(pay(event.slug, { fullName: "Amos Luna", sameNameOk: true })).resolves.toHaveProperty("code");
  });

  it("también revisa a los invitados, pero no los «Invitado N» automáticos", async () => {
    const { event } = await makeEvent({ capacity: 10 });
    await pay(event.slug, { fullName: "Ana", spots: 2, guests: ["Luis Pérez"] });
    await expect(pay(event.slug, { fullName: "Luis Pérez" })).rejects.toMatchObject({ code: "DUPLICATE_NAME" });
    await pay(event.slug, { fullName: "Rosa", spots: 2 });
    await expect(pay(event.slug, { fullName: "Pepe", spots: 2 })).resolves.toHaveProperty("code");
  });

  it("un pago rechazado no cuenta como nombre repetido", async () => {
    const { organizer, event } = await makeEvent();
    await pay(event.slug, { fullName: "Amos Luna" });
    const [r] = await listRegistrations(organizer.id, event.id);
    await reviewPayment(organizer.id, r!.id, { decision: "reject", reason: "No llegó" });
    await expect(pay(event.slug, { fullName: "Amos Luna" })).resolves.toHaveProperty("code");
  });

  it("la misma captura no se usa dos veces, aunque cambie el medio, los ceros o los puntos", async () => {
    const { organizer, event } = await makeEvent();
    await query(`UPDATE organizers SET plin_phone = '912345678' WHERE id = $1`, [organizer.id]);
    await pay(event.slug, { fullName: "Uno", operationNumber: "03378963" });
    await expect(pay(event.slug, { fullName: "Dos", operationNumber: "3378963" })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(pay(event.slug, { fullName: "Dos", operationNumber: "03378963", method: "PLIN" })).rejects.toMatchObject({ code: "CONFLICT" });
    await pay(event.slug, { fullName: "Tres", operationNumber: "784.444.048.0173" });
    await expect(pay(event.slug, { fullName: "Cuatro", operationNumber: "7844440480173" })).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("ya no pide documento al jugador", async () => {
    const { event } = await makeEvent();
    const { code } = await pay(event.slug);
    expect(await registration(code)).toMatchObject({ doc_type: null, doc_number: null });
  });
});

describe("fecha del pago según la captura", () => {
  it("se guarda y marca las capturas de antes de crear el versus", async () => {
    const { organizer, event } = await makeEvent({ capacity: 10 });
    await submitPayment(event.slug, payment({ fullName: "Hoy" }), JPEG, new Date());
    await submitPayment(event.slug, payment({ fullName: "Vieja" }), JPEG, new Date(Date.now() - 10 * 86_400_000));
    await pay(event.slug, { fullName: "Sin fecha" });
    const rows = await listRegistrations(organizer.id, event.id);
    const by = (n: string) => rows.find((r) => r.payer_name === n)!;
    expect(by("Hoy")).toMatchObject({ old_receipt: false });
    expect(by("Hoy").paid_at).toBeInstanceOf(Date);
    expect(by("Vieja")).toMatchObject({ old_receipt: true });
    expect(by("Sin fecha")).toMatchObject({ paid_at: null, old_receipt: false });
  });

  it("advierte por día de pago aunque el versus ya existiera, sin avisar por la medianoche", async () => {
    const { organizer, event } = await makeEvent({ capacity: 10 });
    await query(`UPDATE events SET created_at = '2026-12-10T15:00:00-05:00' WHERE id = $1`, [event.id]);
    const cases: [string, string, string, boolean, boolean][] = [
      ["Mismo día", "2026-12-20T08:00:00-05:00", "2026-12-20T22:00:00-05:00", false, false],
      ["Día anterior", "2026-12-19T20:00:00-05:00", "2026-12-20T10:00:00-05:00", true, false],
      ["Medianoche", "2026-12-19T23:55:00-05:00", "2026-12-20T00:05:00-05:00", false, false],
      ["Antes del versus", "2026-12-09T20:00:00-05:00", "2026-12-20T10:00:00-05:00", true, true],
    ];
    for (const [fullName, paidAt, sentAt] of cases) {
      const { code } = await submitPayment(event.slug, payment({ fullName }), JPEG, new Date(paidAt));
      await query(`UPDATE registrations SET created_at = $2 WHERE code = $1`, [code, sentAt]);
    }
    const rows = await listRegistrations(organizer.id, event.id);
    for (const [name, , , old_receipt, paid_before_event] of cases) {
      expect(rows.find((r) => r.payer_name === name), name).toMatchObject({ old_receipt, paid_before_event });
    }
  });
});

describe("versus con dron y fotos", () => {
  it("se guarda y se puede quitar", async () => {
    const o = await makeOrganizer();
    const e = await createEvent(o, futureInput({ hasDrone: true, hasPhotos: true }));
    expect(e).toMatchObject({ has_drone: true, has_photos: true });
    expect(await createEvent(o, futureInput())).toMatchObject({ has_drone: false, has_photos: false });
  });
});

describe("avisos por correo", () => {
  beforeEach(() => void testOutbox().splice(0));

  it("al pagar avisa a quien organiza y al jugador que dejó su correo", async () => {
    const { event } = await makeEvent();
    const { code } = await pay(event.slug, { email: "Jugador@Correo.com" });
    expect(await registration(code)).toMatchObject({ email: "jugador@correo.com" });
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
      // La de la variable y la del dueño, que siempre está.
      expect(await notifyPlanPayment(p!.id, ORIGIN)).toBe(2);
      expect(testOutbox()[0]).toMatchObject({ to: "dueno@altoque.pe", action: { url: `${ORIGIN}/admin` } });
    } finally {
      process.env.OWNER_EMAILS = "";
    }
  });

  it("rechaza un correo mal escrito", async () => {
    const { event } = await makeEvent();
    await expect(pay(event.slug, { email: "no-es-correo" })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});
