import { describe, expect, it } from "vitest";
import { createEvent, getPublicEvent, changeEventStatus } from "@/server/events";
import { getPaymentByCode, listRegistrations, reviewPayment } from "@/server/registrations";
import { archiveOldEvents } from "@/server/archive";
import { query } from "@/server/db";
import { futureInput, makeEvent, makeOrganizer, pay, registration } from "../support/factories";

describe("crear eventos", () => {
  it("exige un número de Yape o Plin registrado", async () => {
    const organizer = await makeOrganizer({ yape: null });
    await expect(createEvent(organizer, futureInput())).rejects.toMatchObject({ code: "INVALID_STATE" });
  });
  it("rechaza fechas pasadas", async () => {
    const organizer = await makeOrganizer();
    await expect(createEvent(organizer, futureInput({ date: "2020-01-01" }))).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});

describe("pagos de participantes", () => {
  it("multiplica el monto por los cupos y completa los invitados sin nombre", async () => {
    const { event } = await makeEvent();
    const { code } = await pay(event.slug, { spots: 3, guests: ["Pedro"] });
    const row = await registration(code);
    expect(row).toMatchObject({ amount_cents: 4500, spots: 3, status: "PENDING", guest_names: ["Pedro", "Invitado 2"] });
  });

  it("no vende más cupos que la capacidad", async () => {
    const { event } = await makeEvent({ capacity: 4 });
    await pay(event.slug, { spots: 3 });
    await expect(pay(event.slug, { spots: 2 })).rejects.toMatchObject({ code: "EVENT_FULL" });
    await pay(event.slug, { spots: 1 });
    await expect(pay(event.slug)).rejects.toMatchObject({ code: "EVENT_FULL" });
  });

  it("es seguro ante pagos simultáneos", async () => {
    const { event } = await makeEvent({ capacity: 4 });
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => pay(event.slug)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(4);
    expect((await getPublicEvent(event.slug))!.taken).toBe(4);
  });

  it("no acepta el mismo número de operación dos veces", async () => {
    const { event } = await makeEvent();
    await pay(event.slug, { operationNumber: "555666" });
    await expect(pay(event.slug, { operationNumber: "555666" })).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("exige que el monto de la captura sea precio × cupos", async () => {
    const { event } = await makeEvent();
    await expect(pay(event.slug, { spots: 2, receiptAmountCents: 1500 })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(pay(event.slug, { receiptAmountCents: "" })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect((await getPublicEvent(event.slug))!.taken).toBe(0);
  });

  it("no hay reservas: un evento cerrado no recibe pagos", async () => {
    const { organizer, event } = await makeEvent();
    await changeEventStatus(organizer, event.id, { action: "close" });
    await expect(pay(event.slug)).rejects.toMatchObject({ code: "INVALID_STATE" });
  });

  it("rechazar libera los cupos; aprobar los confirma", async () => {
    const { organizer, event } = await makeEvent({ capacity: 2 });
    const a = await pay(event.slug);
    const b = await pay(event.slug);
    const [ra, rb] = await Promise.all([registration(a.code), registration(b.code)]);
    await reviewPayment(organizer.id, ra!.id as string, { decision: "approve" });
    await reviewPayment(organizer.id, rb!.id as string, { decision: "reject", reason: "No llegó el pago" });
    expect((await getPublicEvent(event.slug))!.taken).toBe(1);
    expect((await getPaymentByCode(b.code))!).toMatchObject({ status: "REJECTED", reject_reason: "No llegó el pago" });
    await expect(reviewPayment(organizer.id, ra!.id as string, { decision: "reject", reason: "x" })).rejects.toMatchObject({ code: "INVALID_STATE" });
  });
});

describe("aislamiento y privacidad", () => {
  it("una organizadora no ve ni revisa pagos de otra", async () => {
    const { event } = await makeEvent();
    const { code } = await pay(event.slug);
    const other = await makeOrganizer();
    expect(await listRegistrations(other.id, event.id)).toEqual([]);
    const row = await registration(code);
    await expect(reviewPayment(other.id, row!.id as string, { decision: "approve" })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("la página pública no expone correo ni documentos", async () => {
    const { event } = await makeEvent();
    const pub = (await getPublicEvent(event.slug))! as unknown as Record<string, unknown>;
    expect(pub).not.toHaveProperty("email");
    expect(JSON.stringify(pub)).not.toContain("@gmail.com");
    const { code } = await pay(event.slug, { docNumber: "71234567" });
    const status = (await getPaymentByCode(code))! as unknown as Record<string, unknown>;
    expect(status).not.toHaveProperty("doc_number");
    expect(status.doc_last).toBe("567");
  });

  it("borra la inscripción revisada solo después de siete días", async () => {
    const { organizer, event } = await makeEvent();
    const { code } = await pay(event.slug);
    await reviewPayment(organizer.id, (await registration(code))!.id as string, { decision: "approve" });
    const endedAgo = (days: number) =>
      query(`UPDATE events SET starts_at = now() - make_interval(days => $2, hours => 2), ends_at = now() - make_interval(days => $2, hours => 1) WHERE id = $1`, [event.id, days]);
    await endedAgo(6);
    expect(await archiveOldEvents(organizer.id)).toBe(0);
    await endedAgo(7);
    expect(await archiveOldEvents(organizer.id)).toBe(1);
    expect(await registration(code)).toBeNull();
  });
});
