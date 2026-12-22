// Datos de demostración SOLO para local (idempotente). Nunca se ejecuta en Amplify.
// Crea la organizadora demo (la misma que usa "Entrar como demo") con eventos y pagos.
import "dotenv/config";
import pg from "pg";

if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEV_LOGIN !== "true") {
  console.error("Seed bloqueado: solo para desarrollo local.");
  process.exit(1);
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

try {
  await client.query("BEGIN");
  const { rows } = await client.query(
    `INSERT INTO organizers (google_sub, email, name, holder_name, yape_phone, plin_phone, trial_ends_at)
     VALUES ('local-demo', 'demo@altoque.local', 'Organizadora Demo', 'Ana Demo', '987654321', '987654321', now() + interval '30 days')
     ON CONFLICT (google_sub) DO UPDATE SET google_sub = EXCLUDED.google_sub
     RETURNING id, (xmax = 0) AS created`,
  );
  const { id: organizerId, created } = rows[0];
  if (!created) {
    console.log("Seed: la organizadora demo ya existe; no se duplican datos.");
  } else {
    // Mañana y pasado mañana a las 20:00 (hora de Lima), y uno de la semana pasada para «Reutilizar».
    const at = (days, hour) => `date_trunc('day', now() AT TIME ZONE 'America/Lima') + interval '${days} days ${hour} hours'`;
    const insertEvent = async (slug, name, days, price, capacity) =>
      (
        await client.query(
          `INSERT INTO events (organizer_id, slug, name, venue, address, district, starts_at, ends_at, price_cents, capacity, notes, field_label, court_label, modality)
           VALUES ($1, $2, $3, 'Complejo La Bombonera', 'Av. Primavera 1234', 'Surco',
                   (${at(days, 20)}) AT TIME ZONE 'America/Lima', (${at(days, 21)}) AT TIME ZONE 'America/Lima', $4, $5,
                   'Trae camiseta clara y oscura.', '2', '4', 'F7')
           RETURNING id`,
          [organizerId, slug, name, price, capacity],
        )
      ).rows[0].id;

    const e1 = await insertEvent("pichanga-martes-demo1", "Pichanga martes noche", 1, 1500, 14);
    await insertEvent("pichanga-jueves-demo2", "Pichanga jueves", 3, 1200, 12);
    const past = await insertEvent("pichanga-pasada-demo3", "Pichanga martes noche", -6, 1500, 14);

    const pay = (eventId, code, name, spots, guests, method, op, status) =>
      client.query(
        `INSERT INTO registrations (event_id, organizer_id, code, payer_name, doc_type, doc_number, spots, guest_names,
                                    amount_cents, method, operation_number, status, terms_accepted_at, reviewed_at)
         SELECT $1, $2, $3, $4, 'DNI', '7' || lpad((random()*9999999)::int::text, 7, '0'), $5::int, $6::varchar[],
                e.price_cents * $5::int, $7, $8, $9::text, now(), CASE WHEN $9::text = 'PENDING' THEN NULL ELSE now() END
           FROM events e WHERE e.id = $1`,
        [eventId, organizerId, code, name, spots, guests, method, op, status],
      );
    await pay(e1, "DEMO2345AB", "Carlos Ramírez", 1, [], "YAPE", "10293847", "APPROVED");
    await pay(e1, "DEMO2345CD", "Lucía Torres", 3, ["Pedro", "Invitado 2"], "YAPE", "10293911", "PENDING");
    await pay(e1, "DEMO2345EF", "Jorge Salas", 2, ["Invitado 1"], "PLIN", "55102938", "PENDING");
    await pay(past, "DEMO2345GH", "Carlos Ramírez", 1, [], "YAPE", "10200001", "APPROVED");
    console.log("Seed: organizadora demo, 3 eventos y 4 pagos creados.");
  }
  // Yape de ejemplo de la empresa, para probar el pago de planes.
  await client.query(`UPDATE app_settings SET holder_name = 'Al Toque Deportes (demo)', yape_phone = '999888777' WHERE id = 1 AND yape_phone IS NULL AND plin_phone IS NULL`);
  const hasCup = (await client.query(`SELECT 1 FROM tournaments WHERE slug = 'copa-demo'`)).rowCount;
  if (!hasCup) {
    // 2 horas, 3 equipos, ida y vuelta → 6 partidos de 15 min con 1 min de descanso.
    const cup = (
      await client.query(
        `INSERT INTO tournaments (organizer_id, slug, name, venue, district, field_label, court_label, starts_at, ends_at, legs)
         SELECT $1, 'copa-demo', 'Copa Demo', 'Complejo La Bombonera', 'Surco', '2', '4', d + interval '19 hours', d + interval '21 hours', 2
           FROM (SELECT (date_trunc('day', now() AT TIME ZONE 'America/Lima') + interval '5 days') AT TIME ZONE 'America/Lima' AS d) x
         RETURNING id`,
        [organizerId],
      )
    ).rows[0].id;
    const teams = [];
    for (const [i, name] of ["Los Cracks", "Barrio FC", "La Banda"].entries()) {
      teams.push((await client.query(`INSERT INTO tournament_teams (tournament_id, position, name) VALUES ($1, $2, $3) RETURNING id`, [cup, i + 1, name])).rows[0].id);
    }
    const fixture = [[1, 1, 2, 3, 1], [1, 2, 0, 1, 1], [1, 0, 1, null, null], [2, 2, 1, null, null], [2, 0, 2, null, null], [2, 1, 0, null, null]];
    for (const [i, [leg, home, away, hg, ag]] of fixture.entries()) {
      await client.query(
        `INSERT INTO tournament_matches (tournament_id, seq, leg, home_team_id, away_team_id, home_goals, away_goals) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [cup, i + 1, leg, teams[home], teams[away], hg, ag],
      );
    }
    console.log("Seed: torneo demo creado.");
  }
  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  throw error;
} finally {
  await client.end();
}
