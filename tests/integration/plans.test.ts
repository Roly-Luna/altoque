import { beforeEach, describe, expect, it } from "vitest";
import { query, queryOne } from "@/server/db";
import { createEvent, deleteEvent } from "@/server/events";
import { adminSummary, getSettings, listPlanPayments, reviewPlanPayment, submitPlanPayment, updateSettings } from "@/server/plans";
import type { Organizer } from "@/server/session";
import { planStatus } from "@/lib/plan-status";
import { futureInput, JPEG, makeOrganizer } from "../support/factories";

const settings = { holderName: "Al Toque SAC", yapePhone: "999888777", plinPhone: "", priceMonth: "29", priceEvent: "6", priceTournament: "19" };
let op = 700000;
const pay = (o: Organizer, plan: string, cents: number, extra = {}) =>
  submitPlanPayment(o, { plan, method: "YAPE", operationNumber: String(op++), receiptAmountCents: cents, ...extra }, JPEG);

async function expired() {
  const o = await makeOrganizer();
  await query(`UPDATE organizers SET trial_ends_at = now() - interval '1 day' WHERE id = $1`, [o.id]);
  return reload(o);
}
async function reload(o: Organizer): Promise<Organizer> {
  const row = await queryOne<Partial<Organizer>>(`SELECT trial_ends_at, paid_until, event_credits, tournament_credits FROM organizers WHERE id = $1`, [o.id]);
  return { ...o, ...row };
}

describe("planes", () => {
  beforeEach(async () => void (await updateSettings(settings)));

  it("durante la prueba gratis se crea sin límite y después se pide un plan", async () => {
    const free = await makeOrganizer();
    await createEvent(free, futureInput());
    await expect(createEvent(await expired(), futureInput())).rejects.toMatchObject({ code: "PLAN_REQUIRED" });
  });

  it("si la empresa aún no tiene Yape ni Plin, no bloquea a nadie", async () => {
    await query(`UPDATE app_settings SET yape_phone = NULL, plin_phone = NULL`);
    await createEvent(await expired(), futureInput());
  });

  it("el plan mensual se activa solo al aprobarlo y una única vez", async () => {
    const o = await expired();
    const { id } = (await pay(o, "MONTH", 2900))!;
    expect(planStatus(await reload(o)).unlimited).toBe(false);
    await Promise.allSettled([reviewPlanPayment(id, { decision: "approve" }), reviewPlanPayment(id, { decision: "approve" })]);
    const status = planStatus(await reload(o));
    expect(status).toMatchObject({ kind: "month", unlimited: true });
    expect(status.daysLeft).toBeLessThanOrEqual(31);
    await createEvent(await reload(o), futureInput());
    expect((await adminSummary()).month_cents).toBe(2900);
  });

  it("pagar durante la prueba suma el mes al final, sin perder días", async () => {
    const o = await makeOrganizer();
    await reviewPlanPayment((await pay(o, "MONTH", 2900))!.id, { decision: "approve" });
    expect(planStatus(await reload(o)).daysLeft).toBeGreaterThanOrEqual(43);
  });

  it("un pase sirve para un versus y se devuelve si se elimina antes de jugarse", async () => {
    const o = await expired();
    await reviewPlanPayment((await pay(o, "EVENT", 600))!.id, { decision: "approve" });
    const event = await createEvent(o, futureInput());
    await expect(createEvent(o, futureInput())).rejects.toMatchObject({ code: "PLAN_REQUIRED" });
    await deleteEvent(o.id, event.id);
    expect((await reload(o)).event_credits).toBe(1);
  });

  it("dos creaciones simultáneas no gastan el mismo pase", async () => {
    const o = await expired();
    await query(`UPDATE organizers SET event_credits = 1 WHERE id = $1`, [o.id]);
    const results = await Promise.allSettled([createEvent(o, futureInput()), createEvent(o, futureInput())]);
    expect(results.filter((r) => r.status === "fulfilled").length).toBe(1);
  });

  it("valida monto, operación repetida y un solo pago pendiente", async () => {
    const a = await expired();
    const b = await expired();
    await expect(pay(a, "MONTH", 1000)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await pay(a, "MONTH", 2900, { operationNumber: "12345678" });
    await expect(pay(a, "MONTH", 2900)).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(pay(b, "MONTH", 2900, { operationNumber: "12345678" })).rejects.toMatchObject({ code: "CONFLICT" });
    const [p] = await listPlanPayments(a.id);
    await reviewPlanPayment(p!.id, { decision: "reject", reason: "No llegó el pago" });
    expect(planStatus(await reload(a)).unlimited).toBe(false);
    await pay(a, "MONTH", 2900);
  });

  it("los precios se cambian desde los ajustes", async () => {
    await updateSettings({ ...settings, priceMonth: "35.50" });
    expect((await getSettings()).price_month_cents).toBe(3550);
  });
});
