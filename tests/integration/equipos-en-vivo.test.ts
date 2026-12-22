import { beforeEach, describe, expect, it } from "vitest";
import { query, queryOne } from "@/server/db";
import { createEvent, getPublicEvent, listEventTeams, updateEvent } from "@/server/events";
import { financeReport } from "@/server/finance";
import { renderMail, testOutbox } from "@/server/mail";
import { notifyPaymentReviewed } from "@/server/notify";
import { getSettings, grantOrganizer, updateSettings } from "@/server/plans";
import { signInWithGoogle } from "@/server/organizers";
import { addManualPlayers, eventRoster, listRegistrations, removeManualPlayer, reviewPayment, updateRegistration } from "@/server/registrations";
import { createTournament, getOwnedTournament, updateMatch, updateSchedule } from "@/server/tournaments";
import { toLimaParts } from "@/lib/format";
import { rosterEntries } from "@/lib/share-text";
import { futureInput, makeEvent, makeOrganizer, pay, registration } from "../support/factories";

const ORIGIN = "http://localhost:3000";
const twoTeams = (second: { name: string | null; fullPaid: boolean }) => [{ name: null, fullPaid: false }, second];

describe("equipos del versus", () => {
  it("por defecto hay 2 equipos sin nombre", async () => {
    const { event } = await makeEvent();
    expect(await listEventTeams(event.id)).toMatchObject([
      { position: 1, name: null, full_paid: false },
      { position: 2, name: null, full_paid: false },
    ]);
    expect(event.reserved_spots).toBe(0);
  });

  it("un equipo que pagó completo reserva sus cupos y por el link solo entra el resto", async () => {
    const { event } = await makeEvent({ capacity: 4, teams: twoTeams({ name: "Papis Galácticos FC", fullPaid: true }) });
    expect(event.reserved_spots).toBe(2);
    await pay(event.slug);
    await pay(event.slug);
    await expect(pay(event.slug)).rejects.toMatchObject({ code: "EVENT_FULL" });
    expect((await listEventTeams(event.id))[1]).toMatchObject({ name: "Papis Galácticos FC", full_paid: true });
    expect((await getPublicEvent(event.slug))!.reserved_spots).toBe(2);
  });

  it("valida nombres repetidos, nombre del equipo completo y cupos al editar", async () => {
    const organizer = await makeOrganizer();
    await expect(createEvent(organizer, futureInput({ teams: [{ name: "Rojos" }, { name: "rojos" }] }))).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(createEvent(organizer, futureInput({ teams: twoTeams({ name: null, fullPaid: true }) }))).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    const event = await createEvent(organizer, futureInput({ capacity: 4, teams: [{ name: "A" }, { name: "B" }, { name: "C" }] }));
    expect(await listEventTeams(event.id)).toHaveLength(3);
    await pay(event.slug);
    await pay(event.slug);
    await pay(event.slug);
    // 3 pagados + 2 reservados (4 cupos / 2 equipos) no entran en 4 cupos.
    await expect(updateEvent(organizer, event.id, futureInput({ capacity: 4, teams: twoTeams({ name: "B", fullPaid: true }) }))).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    const updated = await updateEvent(organizer, event.id, futureInput({ capacity: 6, teams: twoTeams({ name: "B", fullPaid: true }) }));
    expect(updated.reserved_spots).toBe(3);
    expect(await listEventTeams(event.id)).toHaveLength(2);
  });
});

describe("jugadores a mano y arqueros", () => {
  it("agrega jugadores que pagaron directo, respeta los cupos y se pueden quitar", async () => {
    const { organizer, event } = await makeEvent({ capacity: 3 });
    await pay(event.slug);
    await addManualPlayers(organizer.id, event.id, { players: [{ name: "Pedro Gómez", keeper: true }, { name: "Di" }] });
    await expect(addManualPlayers(organizer.id, event.id, { players: [{ name: "Otro" }] })).rejects.toMatchObject({ code: "EVENT_FULL" });
    const list = await listRegistrations(organizer.id, event.id);
    const pedro = list.find((r) => r.payer_name === "Pedro Gómez")!;
    expect(pedro).toMatchObject({ method: "MANUAL", status: "APPROVED", operation_number: null, keepers: [0], amount_cents: 1500 });
    // Los pagos con captura no se quitan: se rechazan.
    await expect(removeManualPlayer(organizer.id, list.find((r) => r.method === "YAPE")!.id)).rejects.toMatchObject({ code: "INVALID_STATE" });
    await removeManualPlayer(organizer.id, pedro.id);
    expect(await listRegistrations(organizer.id, event.id)).toHaveLength(2);
    // Otro organizador no puede agregar en un evento ajeno.
    const other = await makeOrganizer();
    await expect(addManualPlayers(other.id, event.id, { players: [{ name: "Xavi" }] })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("el pago en efectivo suma en finanzas como «directo»", async () => {
    const { organizer, event } = await makeEvent();
    await addManualPlayers(organizer.id, event.id, { players: [{ name: "Efectivo" }] });
    const { totals } = await financeReport(organizer.id, "mes", toLimaParts(event.starts_at).date);
    expect(totals.direct).toBe(1500);
    expect(totals.collected).toBeGreaterThanOrEqual(1500);
  });

  it("el jugador marca arqueros al pagar y quien organiza los cambia", async () => {
    const { organizer, event } = await makeEvent({ capacity: 6 });
    const { code } = await pay(event.slug, { spots: 3, guests: ["Luis", ""], keepers: [2, 9, 0] });
    // Solo posiciones válidas para 3 cupos.
    expect((await registration(code))!.keepers).toEqual([0, 2]);
    const [r] = await listRegistrations(organizer.id, event.id);
    await updateRegistration(organizer.id, r!.id, { keepers: [1] });
    expect(rosterEntries(await eventRoster(event.id)).map((e) => e.keeper)).toEqual([false, true, false]);
    const other = await makeOrganizer();
    await expect(updateRegistration(other.id, r!.id, { keepers: [] })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("la lista pública no trae correos, montos ni capturas", async () => {
    const { event } = await makeEvent();
    await pay(event.slug, { email: "jugador@correo.com" });
    const [row] = await eventRoster(event.id);
    expect(Object.keys(row!).sort()).toEqual(["guest_names", "keepers", "payer_name", "spots", "status", "team_slots"]);
  });
});

describe("correos", () => {
  beforeEach(() => void testOutbox().splice(0));

  it("al aprobar, el jugador recibe la lista de quiénes van con arqueros y rival", async () => {
    const { organizer, event } = await makeEvent({ capacity: 6, teams: twoTeams({ name: "Papis FC", fullPaid: true }) });
    await addManualPlayers(organizer.id, event.id, { players: [{ name: "Fabio Ruiz", keeper: true }] });
    await pay(event.slug, { fullName: "Carla Díaz", email: "carla@correo.com" });
    const r = (await listRegistrations(organizer.id, event.id)).find((x) => x.payer_name === "Carla Díaz")!;
    await reviewPayment(organizer.id, r.id, { decision: "approve" });
    await notifyPaymentReviewed(r.id, ORIGIN);
    const mail = testOutbox().find((m) => m.to === "carla@correo.com")!;
    expect(mail.subject).toContain("¡Ya estás en la lista!");
    expect(mail.list!.items).toEqual(["Fabio R. 🧤 ✅", "Carla D. ✅"]);
    expect(mail.list!.title).toContain("Rival: Papis FC");
    const { html, text } = renderMail(mail);
    expect(html).toContain("<strong");
    expect(html).toContain("<ol");
    expect(text).not.toContain("**");
  });

  it("el HTML escapa lo que escribe el jugador", () => {
    const { html } = renderMail({ to: "a@b.co", subject: "x", lines: ["**<b>Hola</b>**"], details: [["<i>", "<script>"]] });
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>Hola");
  });
});

describe("torneo en vivo", () => {
  async function make() {
    const organizer = await makeOrganizer();
    const input = { ...futureInput({ name: "Copa", startTime: "19:00", endTime: "21:00" }), legs: 1, matchMinutes: null, breakMinutes: 1, teams: ["Rojos", "Azules", "Verdes"] };
    const { id } = await createTournament(organizer, input);
    return { organizer, id, detail: () => getOwnedTournament(organizer.id, id) };
  }

  it("empezar, sumar y quitar goles, y terminar", async () => {
    const { organizer, detail } = await make();
    const [first, second] = (await detail()).matches;
    await expect(updateMatch(organizer.id, first!.id, { goal: "home", delta: 1 })).rejects.toMatchObject({ code: "INVALID_STATE" });
    await updateMatch(organizer.id, first!.id, { live: "start" });
    await updateMatch(organizer.id, first!.id, { goal: "home", delta: 1 });
    await updateMatch(organizer.id, first!.id, { goal: "home", delta: 1 });
    await updateMatch(organizer.id, first!.id, { goal: "away", delta: -1 });
    expect((await detail()).matches[0]).toMatchObject({ live: true, home_goals: 2, away_goals: 0 });
    // Empezar otro partido termina el anterior.
    await updateMatch(organizer.id, second!.id, { live: "start" });
    const now = (await detail()).matches;
    expect(now[0]).toMatchObject({ live: false, home_goals: 2 });
    expect(now[1]).toMatchObject({ live: true, home_goals: 0, away_goals: 0 });
    await updateMatch(organizer.id, second!.id, { live: "finish" });
    expect((await detail()).matches[1]!.live).toBe(false);
  });

  it("ajusta el horario y reinicia los resultados", async () => {
    const { organizer, id, detail } = await make();
    await updateSchedule(organizer.id, id, { shift: 5 });
    await updateSchedule(organizer.id, id, { shift: -1 });
    expect((await detail()).tournament.delay_minutes).toBe(4);
    const { tournament } = await detail();
    // «Empieza ahora» 20 minutos después de la hora: el primer partido pendiente arranca ahora.
    const { delay } = await updateSchedule(organizer.id, id, { startNow: true }, new Date(tournament.starts_at.getTime() + 20 * 60_000));
    expect(delay).toBe(20);
    const [m] = (await detail()).matches;
    await updateMatch(organizer.id, m!.id, { homeGoals: 1, awayGoals: 1 });
    await updateSchedule(organizer.id, id, { resetResults: true });
    const after = await detail();
    expect(after.matches.every((x) => x.home_goals === null && !x.live)).toBe(true);
    expect(after.tournament.delay_minutes).toBe(0);
    const other = await makeOrganizer();
    await expect(updateSchedule(other.id, id, { onTime: true })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("prueba gratis configurable", () => {
  const base = { holderName: "Al Toque", yapePhone: "999888777", plinPhone: "", priceMonth: "29", priceEvent: "6", priceTournament: "19" };

  it("las cuentas nuevas usan los días elegidos y se puede aplicar a quienes están en prueba", async () => {
    const before = await makeOrganizer();
    await updateSettings({ ...base, trialDays: 10 });
    expect((await getSettings()).trial_days).toBe(10);
    const created = await signInWithGoogle({ sub: `t-${Date.now()}`, email: `t${Date.now()}@gmail.com`, name: "Nueva" });
    const days = async (id: string) =>
      (await queryOne<{ d: number }>(`SELECT round(extract(epoch FROM trial_ends_at - created_at) / 86400)::int AS d FROM organizers WHERE id = $1`, [id]))!.d;
    expect(await days(created.id)).toBe(10);
    expect(await days(before.id)).toBe(15);
    const { trialsUpdated } = await updateSettings({ ...base, trialDays: 20, applyToTrials: true });
    expect(trialsUpdated).toBeGreaterThan(0);
    expect(await days(before.id)).toBe(20);
    await updateSettings({ ...base, trialDays: 15, applyToTrials: false });
  });

  it("la empresa regala o quita días y regala pases", async () => {
    const o = await makeOrganizer();
    await query(`UPDATE organizers SET trial_ends_at = now() - interval '1 day' WHERE id = $1`, [o.id]);
    await grantOrganizer(o.id, { action: "trial", days: 7 });
    const left = async () => (await queryOne<{ d: number }>(`SELECT round(extract(epoch FROM trial_ends_at - now()) / 86400)::int AS d FROM organizers WHERE id = $1`, [o.id]))!.d;
    expect(await left()).toBe(7);
    await grantOrganizer(o.id, { action: "trial", days: -3 });
    expect(await left()).toBe(4);
    await grantOrganizer(o.id, { action: "credits", events: 2, tournaments: 1 });
    expect(await queryOne(`SELECT event_credits, tournament_credits FROM organizers WHERE id = $1`, [o.id])).toEqual({ event_credits: 2, tournament_credits: 1 });
    await expect(grantOrganizer(o.id, { action: "trial", days: 0 })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});
