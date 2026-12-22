import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { GET as csvRoute } from "@/app/api/admin/metricas/csv/route";
import { PATCH as errorRoute } from "@/app/api/admin/errores/[id]/route";
import { query, queryOne } from "@/server/db";
import { insights, insightsCsv, listAppErrors, pendingErrors, resolveAppError } from "@/server/insights";
import { createSessionToken } from "@/server/session";
import { venueUses, type VenueRow } from "@/lib/venues";
import { change, csvCell, formatMinutes, insightRange, parseDays, percentText, worstStep } from "@/lib/insights";

// «Ahora» fijo: miércoles 16 de diciembre de 2026, 15:00 en Lima. 7 días = del 10 al 16; antes, del 3 al 9.
const NOW = new Date("2026-12-16T15:00:00-05:00");
const at = (day: string, time = "12:00") => new Date(`2026-${day}T${time}:00-05:00`);

let n = 0;
async function organizer(day: string, opts: { time?: string; trialEnds?: string; name?: string } = {}) {
  n += 1;
  const row = await queryOne<{ id: string; email: string }>(
    `INSERT INTO organizers (google_sub, email, name, trial_ends_at, created_at) VALUES ($1, $2, $3, $4, $5) RETURNING id, email`,
    [`ins-${n}`, `ins${n}@gmail.com`, opts.name ?? `Organizador ${n}`, at(opts.trialEnds ?? "12-01"), at(day, opts.time)],
  );
  return row!;
}
async function event(organizerId: string, created: string, opts: { starts?: Date; capacity?: number; price?: number; district?: string | null; modality?: string | null; reserved?: number; name?: string; status?: string } = {}) {
  n += 1;
  const starts = opts.starts ?? at("12-20", "20:00");
  return (await queryOne<{ id: string }>(
    `INSERT INTO events (organizer_id, slug, name, venue, district, modality, starts_at, ends_at, price_cents, capacity, reserved_spots, status, created_at)
     VALUES ($1, $2, $3, 'La Bombonera', $4, $5, $6::timestamptz, $6::timestamptz + interval '1 hour', $7, $8, $9, $10, $11) RETURNING id`,
    [organizerId, `versus-${n}`, opts.name ?? `Versus ${n}`, opts.district ?? null, opts.modality ?? null, starts, opts.price ?? 1500, opts.capacity ?? 10, opts.reserved ?? 0, opts.status ?? "OPEN", at(created)],
  ))!.id;
}
async function paid(organizerId: string, eventId: string, day: string, opts: { spots?: number; status?: string; minutes?: number; manual?: boolean; time?: string } = {}) {
  n += 1;
  const { spots = 1, status = "APPROVED", minutes = 10, manual = false } = opts;
  await query(
    `INSERT INTO registrations (event_id, organizer_id, code, payer_name, spots, guest_names, amount_cents, method, operation_number, status, created_at, reviewed_at)
     VALUES ($1, $2, $3, 'Jugador', $4::int, array_fill('Invitado'::varchar, ARRAY[$4::int - 1]), 1500 * $4::int, $5, $6, $7::text, $8::timestamptz,
             CASE WHEN $7::text = 'PENDING' THEN NULL ELSE $8::timestamptz + make_interval(mins => $9) END)`,
    [eventId, organizerId, String(n).padStart(10, "0"), spots, manual ? "MANUAL" : "YAPE", manual ? null : String(n), status, at(day, opts.time), minutes],
  );
}
const plan = (organizerId: string, day: string, cents = 1500) =>
  query(`INSERT INTO subscription_payments (organizer_id, plan, amount_cents, method, operation_number, status, created_at, reviewed_at) VALUES ($1, 'MONTH', $2, 'YAPE', $3, 'APPROVED', $4, $4)`, [organizerId, cents, String(++n), at(day)]);
const counted = (day: string, name: string, dim: string, count: number, total = 0) => query(`INSERT INTO metric_counts (day, name, dim, count, total) VALUES ($1, $2, $3, $4, $5)`, [`2026-${day}`, name, dim, count, total]);
const active = (organizerId: string, ...days: string[]) => query(`INSERT INTO organizer_activity (organizer_id, day) SELECT $1, unnest($2::date[])`, [organizerId, days.map((d) => `2026-${d}`)]);

beforeEach(async () => {
  await query("TRUNCATE metric_counts, metric_visits, app_errors");
  process.env.OWNER_EMAILS = "";
});

describe("cuentas sin base de datos", () => {
  it("el periodo va por día de Lima y el anterior dura lo mismo", () => {
    expect(insightRange(7, NOW)).toEqual({ days: 7, today: "2026-12-16", from: "2026-12-10", to: "2026-12-17", previousFrom: "2026-12-03" });
    // 04:59 UTC del 17 todavía es 16 en Lima; 05:00 UTC ya es 17.
    expect(insightRange(7, new Date("2026-12-17T04:59:00Z")).today).toBe("2026-12-16");
    expect(insightRange(7, new Date("2026-12-17T05:00:00Z")).today).toBe("2026-12-17");
    expect(["7", "90", "8", undefined, ["7"]].map(parseDays)).toEqual([7, 90, 30, 30, 30]);
  });

  it("no inventa porcentajes", () => {
    expect([change(5, 0), change(0, 0), change(3, 2), change(1, 2)]).toEqual([null, null, 50, -50]);
    expect([percentText(1, 0), percentText(3, 2), percentText(1, 1000), percentText(999, 1000), percentText(1, 2)]).toEqual([null, null, "<1%", "99%", "50%"]);
    expect([0.4, 45, 60, 95, 1500].map(formatMinutes)).toEqual(["menos de 1 min", "45 min", "1 h", "1 h 35 min", "1 d 1 h"]);
  });

  it("señala el paso que más pierde, sin contar a quien todavía puede llegar", () => {
    const steps = (...values: number[]) => values.map((value) => ({ label: "x", value }));
    expect(worstStep(steps(100, 50, 10, 9))).toBe(2);
    expect(worstStep(steps(4, 0))).toBeNull(); // pocos datos
    expect(worstStep(steps(10, 10, 10))).toBeNull(); // nadie se pierde
    expect(worstStep([{ label: "a", value: 10 }, { label: "b", value: 8 }, { label: "c", value: 0, waiting: 8 }])).toBeNull();
    expect(worstStep(steps(140, 14, 14))).toBeNull(); // el primero son vistas, no personas
  });

  it("el CSV no ejecuta fórmulas", () => {
    expect(["=1+1", "+51", "-2", "@a", " =1", 'Hola, "Beto"', "Surco"].map(csvCell)).toEqual(["'=1+1", "'+51", "'-2", "'@a", "' =1", '"Hola, ""Beto"""', "Surco"]);
    expect([csvCell(-2), csvCell(null)]).toEqual(["-2", ""]);
  });
});

describe("métricas de la cuenta dueña", () => {
  it("sin datos da ceros y nulos, nunca NaN", async () => {
    const d = await insights(30, NOW);
    expect(d.daily).toHaveLength(30);
    expect(Object.values(d.summary)).toEqual(Array(7).fill({ value: 0, before: 0, change: null }));
    expect([...d.organizerSteps, ...d.playerSteps].map((s) => s.value)).toEqual(Array(10).fill(0));
    expect(d).toMatchObject({ measuredSince: null, topEvents: [], topTournaments: [], venues: [], cohorts: [], topOrganizers: [], leaving: { total: 0, list: [] }, reviews: { total: 0, rejected: 0, medianMinutes: null } });
    expect(d.active).toEqual({ today: 0, week: 0, month: 0, total: 0, since: null });
    expect(d.storage.database).toBeGreaterThan(0);
    expect(JSON.stringify(d)).not.toContain("NaN");
    expect(insightsCsv(d)).not.toMatch(/NaN|undefined|null/);
  });

  it("suma cada día de Lima en su periodo y compara con el anterior", async () => {
    // Bordes: 00:00 del 10 entra; 23:59 del 9 es del anterior; 23:59 del 2 queda fuera.
    const a = await organizer("12-10", { time: "00:00" });
    await organizer("12-09", { time: "23:59" });
    await organizer("12-02", { time: "23:59" });
    await organizer("12-16", { time: "23:59" });
    const now = await event(a.id, "12-11");
    const before = await event(a.id, "12-05");
    await paid(a.id, now, "12-11", { spots: 3 });
    await paid(a.id, now, "12-16", { spots: 1, manual: true });
    await paid(a.id, now, "12-12", { spots: 5, status: "PENDING" });
    await paid(a.id, now, "12-12", { spots: 5, status: "REJECTED" });
    await paid(a.id, before, "12-05", { spots: 2 });
    await plan(a.id, "12-15");
    await counted("12-01", "source", "directo", 9);
    await counted("12-04", "source", "directo", 4);
    await counted("12-10", "source", "directo", 2);
    await counted("12-10", "source", "whatsapp", 3);
    await query(`INSERT INTO metric_visits (day, visitor) VALUES ('2026-12-11', 'a'), ('2026-12-11', 'b')`);

    const { summary, daily } = await insights(7, NOW);
    expect(daily.map((d) => d.day)).toEqual(["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16"]);
    expect(summary.accounts).toEqual({ value: 2, before: 1, change: 100 });
    expect(summary.events).toEqual({ value: 1, before: 1, change: 0 });
    expect(summary.players).toEqual({ value: 4, before: 2, change: 100 });
    expect(summary.moved_cents).toEqual({ value: 6000, before: 3000, change: 100 });
    expect(summary.plan_cents).toEqual({ value: 1500, before: 0, change: null });
    expect(summary.visitors).toEqual({ value: 7, before: 4, change: 75 });
    expect(daily[0]).toMatchObject({ visitors: 5, accounts: 1 });
    expect(daily[6]).toMatchObject({ players: 1, accounts: 1 });
    // El periodo anterior de 30 días no se midió completo: no se comparan visitantes.
    expect((await insights(30, NOW)).summary.visitors).toMatchObject({ value: 20, change: null });
  });

  it("embudo de organizadores: cada paso exige los anteriores", async () => {
    await counted("12-10", "view", "inicio", 40);
    const people = await Promise.all(["12-10", "12-11", "12-12", "12-13"].map((d, i) => organizer(d, { trialEnds: i === 1 ? "12-31" : "12-14" })));
    const [a, b, c, d] = people as [typeof people[0], typeof people[0], typeof people[0], typeof people[0]];
    for (const o of [a, b]) await paid(o.id, await event(o.id, "12-13"), "12-13");
    await event(c.id, "12-13");
    await plan(a.id, "12-15");
    // Pagó sin crear nada: no salta pasos.
    await plan(d.id, "12-15");
    const { organizerSteps } = await insights(7, NOW);
    expect(organizerSteps.map((s) => s.value)).toEqual([40, 4, 3, 2, 1]);
    expect(organizerSteps[4]).toMatchObject({ waiting: 1 });
    // Quien borró su versus sí había creado uno.
    await query(`INSERT INTO deleted_items (organizer_id, kind, name, venue, starts_at, ends_at) VALUES ($1, 'EVENT', 'x', 'y', now(), now())`, [d.id]);
    expect((await insights(7, NOW)).organizerSteps.map((s) => s.value)).toEqual([40, 4, 4, 2, 1]);
  });

  it("embudo de jugadores: desde que se miden las visitas y sin los agregados a mano", async () => {
    await counted("12-12", "view", "versus", 20);
    await counted("12-12", "action", "empezo_pago", 10);
    await counted("12-12", "action", "eligio_captura", 6);
    const o = await organizer("12-01");
    const e = await event(o.id, "12-02", { capacity: 50 });
    await paid(o.id, e, "12-11"); // antes de medir: no entra al embudo, sí a los inscritos
    await paid(o.id, e, "12-12");
    await paid(o.id, e, "12-13");
    await paid(o.id, e, "12-13", { manual: true });
    await paid(o.id, e, "12-14", { status: "REJECTED" });
    await paid(o.id, e, "12-14", { status: "PENDING" });
    const { playerSteps, summary, measuredSince } = await insights(7, NOW);
    expect(measuredSince).toBe("2026-12-12");
    expect(playerSteps.map((s) => s.value)).toEqual([20, 10, 6, 4, 2]);
    expect(playerSteps[4]).toMatchObject({ waiting: 1 });
    expect(summary.players.value).toBe(4);
  });

  it("versus con más inscritos, llenado y lo que se repite", async () => {
    const o = await organizer("12-01");
    // Viernes 18 a las 20:00 y sábado 19 a las 23:00 en Lima (ya es domingo en UTC).
    const friday = at("12-18", "20:00");
    const big = await event(o.id, "12-11", { name: "Grande", capacity: 10, reserved: 5, district: "surco", modality: "F7", starts: friday });
    const small = await event(o.id, "12-12", { name: "Chico", capacity: 4, district: " Surco ", modality: "F7", starts: friday, price: 1000 });
    await event(o.id, "12-13", { capacity: 4, district: "Lince", starts: at("12-19", "23:00"), price: 1000 });
    const canceled = await event(o.id, "12-14", { status: "CANCELED", starts: friday, price: 1000 });
    await event(o.id, "12-05", { district: "Lince" });
    await paid(o.id, big, "12-12", { spots: 3 });
    await paid(o.id, big, "12-05", { spots: 1 }); // del periodo anterior: suma al llenado, no a los inscritos
    await paid(o.id, small, "12-12", { spots: 4 });
    await paid(o.id, canceled, "12-14", { spots: 6 });
    const { topEvents, repeated } = await insights(7, NOW);
    expect(topEvents.map((e) => [e.name, e.players, e.filled])).toEqual([["Chico", 4, 100], ["Grande", 3, 90]]);
    expect(repeated.districts).toEqual([{ label: "Surco", count: 2 }, { label: "Lince", count: 1 }, { label: null, count: 1 }]);
    expect(repeated.modalities).toEqual([{ label: "F7", count: 2 }, { label: null, count: 2 }]);
    expect(repeated.prices).toEqual([{ cents: 1000, count: 3 }, { cents: 1500, count: 1 }]);
    expect(repeated.slots).toEqual([{ dow: 4, hour: 20, count: 3 }, { dow: 5, hour: 23, count: 1 }]);
  });

  it("canchas más usadas: junta el mismo local, con su mapa y sus campos", async () => {
    const o = await organizer("12-01");
    const used = async (day: string, venue: string, field: string | null, court: string | null, opts: { district?: string; maps?: string; status?: string } = {}) => {
      const id = await event(o.id, day, { district: opts.district, status: opts.status });
      await query(`UPDATE events SET venue = $2, field_label = $3, court_label = $4, maps_url = $5 WHERE id = $1`, [id, venue, field, court, opts.maps ?? null]);
      return id;
    };
    const first = await used("12-10", "La Canchita", "2", "C", { district: "Surco", maps: "https://maps.app.goo.gl/viejo" });
    await used("12-11", "la  cánchita ", "Campo 2", "c", { maps: "https://maps.app.goo.gl/nuevo" });
    await used("12-12", "La Canchita", "4", "A", { district: "surco" });
    await used("12-12", "La Canchita", null, null, { district: "Surco" });
    await used("12-13", "El Golazo", "2", "4");
    await used("12-13", "El Golazo", "2", "C", { status: "CANCELED" }); // cancelado: no se usó
    await used("12-09", "El Golazo", "2", "C"); // antes del periodo
    await paid(o.id, first, "12-10", { spots: 3 });
    await paid(o.id, first, "12-10", { spots: 2, status: "PENDING" });
    await query(
      `INSERT INTO tournaments (organizer_id, slug, name, venue, field_label, court_label, starts_at, ends_at, created_at)
       VALUES ($1, 'copa-canchas', 'Copa', 'La Canchita', '2', 'C', $2::timestamptz, $2::timestamptz + interval '3 hours', $3)`,
      [o.id, at("12-20"), at("12-14")],
    );
    const d = await insights(7, NOW);
    expect(d.venues.map(({ venue, maps_url, events, tournaments, uses, players, unlabeled, courts }) => ({ venue, maps_url, events, tournaments, uses, players, unlabeled, courts: courts.map((c) => [c.label, c.count]) }))).toEqual([
      { venue: "La Canchita", maps_url: "https://maps.app.goo.gl/nuevo", events: 4, tournaments: 1, uses: 5, players: 3, unlabeled: 1, courts: [["2C", 3], ["4A", 1]] },
      { venue: "El Golazo", maps_url: null, events: 1, tournaments: 0, uses: 1, players: 0, unlabeled: 0, courts: [["Campo 2, Cancha 4", 1]] },
    ]);
    const csv = insightsCsv(d);
    expect(csv).toContain("La Canchita,,Surco,https://maps.app.goo.gl/nuevo,4,1,3");
    expect(csv).toContain("La Canchita,2C,3");
    expect(csv).toContain("De dónde vienen,Facebook,0");
  });

  it("dos locales con el mismo nombre en distritos distintos no se juntan", () => {
    const row = (district: string | null): VenueRow => ({ venue: "La 10", address: null, district, maps_url: null, field_label: null, court_label: null, events: 1, tournaments: 0, players: 0, last_at: at("12-10") });
    expect(venueUses([row("Surco"), row("Lince"), row(null)])).toHaveLength(3);
    expect(venueUses([row("Surco"), row(null)])).toMatchObject([{ uses: 2, district: "Surco" }]);
  });

  it("activos, retención por semana y quienes se están yendo", async () => {
    // Semana del lunes 30 de noviembre: dos cuentas; una vuelve la semana +1 y las dos la +2 (la actual).
    const a = await organizer("11-30", { name: "Ana" });
    const b = await organizer("12-06", { name: "Beto", time: "23:59" }); // domingo: misma semana
    const c = await organizer("12-07", { name: "Caro", time: "00:00" }); // lunes: semana siguiente
    await active(a.id, "11-30", "12-08", "12-09", "12-16");
    await active(b.id, "12-06", "12-14");
    await active(c.id, "12-07");
    const gone = await organizer("10-01", { name: "Dani" });
    await event(gone.id, "10-05");
    await active(gone.id, "12-02"); // 14 días justos
    const almost = await organizer("10-01", { name: "Eva" });
    await event(almost.id, "10-05");
    await active(almost.id, "12-03"); // 13 días
    const quiet = await organizer("10-02", { name: "Fito" }); // nunca se midió: vale lo último que creó
    await event(quiet.id, "10-20");
    await organizer("10-03", { name: "Gabo" }); // no creó nada: no está en la lista
    const boss = await organizer("10-01", { name: "Dueño" });
    await event(boss.id, "10-05");
    process.env.OWNER_EMAILS = boss.email;

    const d = await insights(7, NOW);
    expect(d.active).toEqual({ today: 1, week: 2, month: 5, total: 8, since: "2026-11-30" });
    expect(d.cohorts).toEqual([
      { week: "2026-11-30", size: 2, back: [1, 2, null, null, null], current: 1 },
      { week: "2026-12-07", size: 1, back: [0, null, null, null, null], current: 0 },
    ]);
    expect(d.leaving.total).toBe(2);
    expect(d.leaving.list.map((l) => [l.name, l.last_day, l.created])).toEqual([["Dani", "2026-12-02", 1], ["Fito", "2026-10-20", 1]]);
    expect(d.topOrganizers.map((o) => [o.name, o.days])).toEqual([["Ana", 1], ["Beto", 1]]);
  });

  it("revisión de pagos, tiempos de carga, horas y nombres desconocidos", async () => {
    const o = await organizer("12-01");
    const e = await event(o.id, "12-02", { capacity: 50 });
    for (const minutes of [5, 20, 60]) await paid(o.id, e, "12-12", { minutes });
    await paid(o.id, e, "12-12", { status: "REJECTED", minutes: 900 });
    await counted("12-10", "load", "inicio", 2, 3000);
    await counted("12-11", "load", "inicio", 2, 5000);
    await counted("12-11", "hour", "20", 7);
    await counted("12-11", "source", "inventado", 1);
    await counted("12-11", "device", "celular", 1);
    const d = await insights(7, NOW);
    expect(d.reviews).toEqual({ total: 4, rejected: 1, medianMinutes: 20 });
    expect(d.loads).toEqual([{ key: "inicio", label: "Portada", ms: 2000, count: 4 }]);
    expect(d.hours[20]).toBe(7);
    // Lo que nadie usó sale en 0 y un nombre desconocido no se muestra.
    expect(d.sources.map((s) => [s.label, s.count])).toEqual([["WhatsApp", 0], ["Instagram", 0], ["Facebook", 0], ["TikTok", 0], ["Google", 0], ["Directo", 0], ["Otros", 0]]);
    expect(d.devices.map((s) => [s.label, s.count])).toEqual([["Celular", 1], ["Tablet", 0], ["Computadora", 0]]);
  });
});

describe("acceso y errores", () => {
  async function request(url: string, email: string | null, init: { method?: string; body?: string } = {}) {
    const headers: Record<string, string> = { "x-altoque": "1" };
    if (email) {
      const row = (await queryOne<{ id: string; session_version: number }>(`SELECT id, session_version FROM organizers WHERE email = $1`, [email]))!;
      headers.cookie = `at_session=${(await createSessionToken(row.id, row.session_version)).token}`;
    }
    return new NextRequest(`http://localhost:3000${url}`, { ...init, headers });
  }
  const newError = async (fingerprint: string, last: string, resolved = false) =>
    (await queryOne<{ id: string }>(`INSERT INTO app_errors (fingerprint, source, message, path, last_at, resolved) VALUES ($1, 'SERVER', 'Falló', '/e', $2, $3) RETURNING id`, [fingerprint, at(last), resolved]))!.id;

  it("solo la cuenta dueña descarga el CSV y resuelve errores", async () => {
    const owner = await organizer("12-01");
    const normal = await organizer("12-01", { name: "=cmd()" });
    process.env.OWNER_EMAILS = owner.email;
    const e = await event(normal.id, "12-02");
    await query(`UPDATE events SET name = '=1+1', created_at = now() WHERE id = $1`, [e]);
    await paid(normal.id, e, "12-12");
    await query(`UPDATE registrations SET created_at = now()`);
    const id = await newError("a", "12-10");
    const params = Promise.resolve({ id });
    const none = { params: Promise.resolve({}) };
    const body = JSON.stringify({ resolved: true });

    expect((await csvRoute(await request("/api/admin/metricas/csv", null), none)).status).toBe(401);
    expect((await csvRoute(await request("/api/admin/metricas/csv", normal.email), none)).status).toBe(404);
    expect((await errorRoute(await request("/x", normal.email, { method: "PATCH", body }), { params })).status).toBe(404);
    expect(await pendingErrors()).toBe(1);

    const csv = await csvRoute(await request("/api/admin/metricas/csv?dias=7", owner.email), none);
    expect(csv.headers.get("content-type")).toContain("text/csv");
    expect(await csv.text()).toContain("'=1+1,'=cmd(),La Bombonera");
    expect((await errorRoute(await request("/x", owner.email, { method: "PATCH", body }), { params })).status).toBe(200);
    expect(await pendingErrors()).toBe(0);
  });

  it("pendientes primero y lo más reciente arriba; se puede reabrir", async () => {
    const old = await newError("a", "12-01");
    const done = await newError("b", "12-15", true);
    const recent = await newError("c", "12-10");
    expect((await listAppErrors()).map((e) => e.id)).toEqual([recent, old, done]);
    await resolveAppError(done, { resolved: false });
    expect((await listAppErrors())[0]!.id).toBe(done);
    await expect(resolveAppError(done, {})).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(resolveAppError("no-uuid", { resolved: true })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
