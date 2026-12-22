import { afterEach, describe, expect, it, vi } from "vitest";
import { IMAGES_FROM, maybeCleanup, runCleanup } from "@/server/cleanup";
import { pool, query, queryOne } from "@/server/db";
import { createEvent, getPublicEvent, listEventTeams, setEventPhoto, setEventTeamLogo } from "@/server/events";
import { getQr, setQr } from "@/server/organizers";
import { reviewPlanPayment, submitPlanPayment, updateSettings } from "@/server/plans";
import { createTournament, updateTeam } from "@/server/tournaments";
import { futureInput, JPEG, makeEvent, makeOrganizer, pay, registration } from "../support/factories";

const endedAgo = (table: "events" | "tournaments", id: string, days: number) =>
  query(`UPDATE ${table} SET starts_at = now() - make_interval(days => $2, hours => 2), ends_at = now() - make_interval(days => $2, hours => 1) WHERE id = $1`, [id, days]);

async function fullEvent() {
  const { organizer, event } = await makeEvent();
  await setEventPhoto(organizer.id, event.id, JPEG);
  await setEventTeamLogo(organizer.id, event.id, 1, JPEG);
  const { code } = await pay(event.slug);
  return { organizer, event, code };
}

afterEach(() => void vi.restoreAllMocks());

describe("limpieza de imágenes", () => {
  it("borra las del versus a los 7 días, no a los 6, y conserva el pago", async () => {
    const { event, code } = await fullEvent();
    const before = await registration(code);
    await endedAgo("events", event.id, 6);
    expect(await runCleanup(true)).toMatchObject({ receipts: 0, photos: 0, logos: 0 });
    await endedAgo("events", event.id, 7);
    expect(await runCleanup(true)).toMatchObject({ receipts: 1, photos: 1, logos: 1 });
    expect(await registration(code)).toEqual({ ...before, receipt: null, receipt_mime: null });
    // La página del versus viejo sigue abriendo, sin foto y con el escudo de respaldo.
    expect(await getPublicEvent(event.slug)).toMatchObject({ photo_v: null });
    expect((await listEventTeams(event.id)).map((t) => t.logo_v)).toEqual([null, null]);
  });

  it("borra los logos de un torneo y conserva equipos y partidos", async () => {
    const organizer = await makeOrganizer();
    const input = { ...futureInput({ startTime: "18:00", endTime: "21:00" }), legs: 1, matchMinutes: null, breakMinutes: 1, teams: ["Rojos", "Azules", "Verdes"] };
    const { id, teams } = await createTournament(organizer, input);
    await updateTeam(organizer.id, teams[0]!, "Rojos", JPEG);
    await endedAgo("tournaments", id, 6);
    expect((await runCleanup(true)).logos).toBe(0);
    // Suspendido: faltan partidos, así que conserva sus logos hasta 60 días.
    await endedAgo("tournaments", id, 8);
    expect((await runCleanup(true)).logos).toBe(0);
    await query(`UPDATE tournament_matches SET home_goals = 1, away_goals = 0 WHERE tournament_id = $1`, [id]);
    expect((await runCleanup(true)).logos).toBe(1);
    await updateTeam(organizer.id, teams[0]!, "Rojos", JPEG);
    await query(`UPDATE tournament_matches SET home_goals = NULL, away_goals = NULL WHERE tournament_id = $1`, [id]);
    await endedAgo("tournaments", id, 61);
    expect((await runCleanup(true)).logos).toBe(1);
    expect(await query(`SELECT 1 FROM tournament_teams WHERE tournament_id = $1`, [id])).toHaveLength(3);
    expect(await query(`SELECT 1 FROM tournament_matches WHERE tournament_id = $1`, [id])).toHaveLength(3);
    // Reutilizar el torneo pide logos que ya no existen: se crea igual, sin ellos.
    await createTournament(organizer, { ...input, logosFrom: teams });
  });

  it("borra la captura de un plan 7 días después de revisarla, nunca antes de revisarla", async () => {
    await updateSettings({ holderName: "Al Toque", yapePhone: "999888777", plinPhone: "", priceMonth: "15", priceEvent: "4", priceTournament: "10" });
    const o = await makeOrganizer();
    const { id } = (await submitPlanPayment(o, { plan: "MONTH", method: "YAPE", operationNumber: "990001", receiptAmountCents: 1500 }, JPEG))!;
    await query(`UPDATE subscription_payments SET created_at = now() - interval '40 days' WHERE id = $1`, [id]);
    expect((await runCleanup(true)).planReceipts).toBe(0);
    await reviewPlanPayment(id, { decision: "approve" });
    await query(`UPDATE subscription_payments SET reviewed_at = now() - interval '6 days' WHERE id = $1`, [id]);
    expect((await runCleanup(true)).planReceipts).toBe(0);
    await query(`UPDATE subscription_payments SET reviewed_at = now() - interval '8 days' WHERE id = $1`, [id]);
    expect((await runCleanup(true)).planReceipts).toBe(1);
    expect(await queryOne(`SELECT status, amount_cents, receipt FROM subscription_payments WHERE id = $1`, [id])).toEqual({ status: "APPROVED", amount_cents: 1500, receipt: null });
  });

  it("no toca el QR de cobro", async () => {
    const { organizer, event } = await fullEvent();
    await setQr(organizer.id, JPEG);
    await query(`UPDATE app_settings SET qr_image = $1, qr_mime = $2`, [JPEG.buffer, JPEG.mime]);
    await endedAgo("events", event.id, 400);
    await runCleanup(true);
    expect((await getQr(organizer.id))!.qr_image).toEqual(JPEG.buffer);
    expect(await queryOne(`SELECT qr_mime FROM app_settings WHERE qr_image IS NOT NULL`)).toEqual({ qr_mime: JPEG.mime });
    await query(`UPDATE app_settings SET qr_image = NULL, qr_mime = NULL`);
  });

  it("reutilizar un versus cuya foto y logos ya se borraron funciona igual", async () => {
    const { organizer, event } = await fullEvent();
    const [team] = await listEventTeams(event.id);
    await endedAgo("events", event.id, 8);
    await runCleanup(true);
    const teams = [{ name: "Rojos", fullPaid: false, logoFrom: team!.id }, { name: "Azules", fullPaid: false }];
    const copy = await createEvent(organizer, futureInput({ teams }), event.id);
    expect(copy.photo_v).toBeNull();
    expect((await listEventTeams(copy.id)).map((t) => [t.name, t.logo_v])).toEqual([["Rojos", null], ["Azules", null]]);
  });
});

describe("antes de la fecha avisada", () => {
  it("solo borra las capturas de los jugadores", async () => {
    const { event } = await fullEvent();
    await endedAgo("events", event.id, 8);
    expect(await runCleanup(false)).toMatchObject({ receipts: 1, photos: 0, logos: 0 });
  });
});

describe("poda de métricas", () => {
  it("borra solo lo que pasó su plazo", async () => {
    const o = await makeOrganizer();
    await query(`TRUNCATE metric_visits, metric_counts, organizer_activity, app_errors`);
    const day = (n: number) => `(now() AT TIME ZONE 'America/Lima')::date - ${n}`;
    await query(`INSERT INTO metric_visits (day, visitor) VALUES (${day(90)}, 'a'), (${day(91)}, 'b')`);
    await query(`INSERT INTO metric_counts (day, name, dim) VALUES (${day(730)}, 'view', 'a'), (${day(731)}, 'view', 'b')`);
    await query(`INSERT INTO organizer_activity (day, organizer_id) VALUES (${day(400)}, $1), (${day(401)}, $1)`, [o.id]);
    await query(
      `INSERT INTO app_errors (fingerprint, source, message, path, last_at)
       VALUES ('a', 'SERVER', 'x', '/', now() - interval '29 days'), ('b', 'SERVER', 'x', '/', now() - interval '31 days')`,
    );
    expect((await runCleanup(true)).metrics).toBe(4);
    for (const table of ["metric_visits", "metric_counts", "organizer_activity", "app_errors"]) {
      expect(await query(`SELECT 1 FROM ${table}`), table).toHaveLength(1);
    }
    await query(`TRUNCATE metric_visits, metric_counts, organizer_activity, app_errors`);
  });
});

describe("cuándo corre", () => {
  it("si otra instancia ya está limpiando, no hace nada", async () => {
    const { event } = await fullEvent();
    await endedAgo("events", event.id, 8);
    const other = await (await pool()).connect();
    try {
      await other.query(`BEGIN`);
      await other.query(`SELECT pg_advisory_xact_lock(hashtext('altoque.cleanup'))`);
      expect((await runCleanup(true)).photos).toBe(0);
    } finally {
      await other.query(`ROLLBACK`);
      other.release();
    }
    expect((await runCleanup(true)).photos).toBe(1);
  });

  it("corre una vez por hora y nunca lanza", async () => {
    const photo = (id: string) => queryOne<{ has: boolean }>(`SELECT photo IS NOT NULL AS has FROM events WHERE id = $1`, [id]);
    const start = Math.max(Date.now(), IMAGES_FROM);
    const clock = vi.spyOn(Date, "now");
    clock.mockReturnValue(start);
    const { organizer, event } = await fullEvent();
    await endedAgo("events", event.id, 8);
    await maybeCleanup();
    expect(await photo(event.id)).toEqual({ has: false });

    await setEventPhoto(organizer.id, event.id, JPEG);
    clock.mockReturnValue(start + 50 * 60_000);
    await maybeCleanup();
    expect(await photo(event.id)).toEqual({ has: true });

    // Pasada la hora vuelve a correr; si la base falla, solo queda en el registro.
    clock.mockReturnValue(start + 62 * 60_000);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await query(`ALTER TABLE events RENAME TO events_x`);
    try {
      await expect(maybeCleanup()).resolves.toBeUndefined();
    } finally {
      await query(`ALTER TABLE events_x RENAME TO events`);
    }
    expect(log).toHaveBeenCalledOnce();

    clock.mockReturnValue(start + 130 * 60_000);
    await maybeCleanup();
    expect(await photo(event.id)).toEqual({ has: false });
  });
});
