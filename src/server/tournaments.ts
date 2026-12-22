import "server-only";
import { isUniqueViolation, query, queryOne, transaction, type Client } from "./db";
import { rememberDeleted, type DeletedItem } from "./deleted";
import { AppError, invalidState, notFound } from "./errors";
import { trackAction } from "./metrics";
import { refundPass, requirePass } from "./plans";
import { eventSlug } from "./ids";
import { readImage } from "./images";
import { assertUuid, parse } from "./validate";
import type { Organizer } from "./session";
import { minutesBetween, toTimes } from "@/lib/format";
import { MAX_TEAMS, matchStart, planProblem, planTournament, roundRobin } from "@/lib/tournament";
import { matchSchema, scheduleSchema, teamNameSchema, tournamentSchema, tournamentUpdateSchema } from "@/lib/validators";

export interface TournamentRow {
  id: string;
  organizer_id: string;
  slug: string;
  name: string;
  venue: string;
  address: string | null;
  district: string | null;
  maps_url: string | null;
  field_label: string | null;
  court_label: string | null;
  starts_at: Date;
  ends_at: Date;
  legs: 1 | 2;
  match_minutes: number | null;
  break_minutes: number;
  /** Atraso del horario en minutos (en vivo). */
  delay_minutes: number;
}

export interface TeamRow {
  id: string;
  name: string;
  /** Orden en el torneo: define la forma y el color de su escudo si no tiene logo. */
  position: number;
  /** Versión del logo para el caché, o null si no tiene. */
  logo_v: number | null;
}

export interface MatchRow {
  id: string;
  leg: number;
  home_team_id: string;
  away_team_id: string;
  home_goals: number | null;
  away_goals: number | null;
  /** Se está jugando: el marcador es parcial y todavía no cuenta en la tabla. */
  live: boolean;
}

export interface TournamentDetail {
  tournament: TournamentRow;
  teams: TeamRow[];
  matches: MatchRow[];
}

type Image = { buffer: Buffer; mime: string };
type Settings = Pick<TournamentRow, "legs" | "match_minutes" | "break_minutes" | "starts_at" | "ends_at">;

const COLUMNS = `id, organizer_id, slug, name, venue, address, district, maps_url, field_label, court_label,
  starts_at, ends_at, legs, match_minutes, break_minutes, delay_minutes`;

export const planFor = (t: Settings, teams: number) =>
  planTournament({
    teams,
    legs: t.legs,
    totalMinutes: minutesBetween(t.starts_at, t.ends_at),
    breakMinutes: t.break_minutes,
    matchMinutes: t.match_minutes,
  });

/** Los partidos siempre deben entrar en la reserva de la cancha. */
function assertFits(t: Settings, teams: number) {
  const problem = planProblem(planFor(t, teams));
  if (problem) throw new AppError("VALIDATION_ERROR", problem, { matchMinutes: "No entra en la reserva" });
}

async function generateMatches(client: Client, tournamentId: string, legs: 1 | 2) {
  await client.query(`DELETE FROM tournament_matches WHERE tournament_id = $1`, [tournamentId]);
  const { rows } = await client.query<{ id: string }>(`SELECT id FROM tournament_teams WHERE tournament_id = $1 ORDER BY position`, [tournamentId]);
  const pairs = roundRobin(rows.length, legs);
  await client.query(
    `INSERT INTO tournament_matches (tournament_id, seq, leg, home_team_id, away_team_id)
     SELECT $1, m.ord, m.leg, m.home, m.away
       FROM unnest($2::int[], $3::uuid[], $4::uuid[]) WITH ORDINALITY AS m(leg, home, away, ord)`,
    [tournamentId, pairs.map((p) => p.leg), pairs.map((p) => rows[p.home]!.id), pairs.map((p) => rows[p.away]!.id)],
  );
}

/** Bloquea el torneo propio: los cambios de equipos, tiempos y resultados se aplican de a uno. */
async function lockOwned(client: Client, organizerId: string, tournamentId: string) {
  const { rows } = await client.query<TournamentRow>(
    `SELECT ${COLUMNS} FROM tournaments WHERE id = $1 AND organizer_id = $2 FOR UPDATE`,
    [tournamentId, organizerId],
  );
  if (!rows[0]) throw notFound("El torneo");
  const counts = await client.query<{ teams: number; played: number }>(
    `SELECT (SELECT count(*) FROM tournament_teams WHERE tournament_id = $1)::int AS teams,
            (SELECT count(*) FROM tournament_matches WHERE tournament_id = $1 AND home_goals IS NOT NULL)::int AS played`,
    [tournamentId],
  );
  return { tournament: rows[0], ...counts.rows[0]! };
}

/** Cambiar los cruces borraría resultados: primero hay que quitarlos. */
function assertNoResults(played: number) {
  if (played > 0) throw invalidState("Ya hay resultados registrados. Bórralos antes de cambiar los equipos o el formato.");
}

async function uniqueTeamName<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (isUniqueViolation(error, "tournament_teams_name_unique")) {
      throw new AppError("CONFLICT", "Ya hay un equipo con ese nombre.", { name: "Nombre repetido" });
    }
    throw error;
  }
}

/** Logo opcional. undefined = no se envió (se conserva el actual). */
export async function readLogo(file: FormDataEntryValue | null): Promise<Image | undefined> {
  return file ? readImage(file, 60_000, "el logo") : undefined;
}

export async function createTournament(organizer: Organizer, input: unknown) {
  const data = parse(tournamentSchema, input);
  const { startsAt, endsAt } = toTimes(data.date, data.startTime, data.endTime);
  if (startsAt <= new Date()) throw new AppError("VALIDATION_ERROR", "La fecha y hora deben ser futuras.", { date: "Elige una fecha futura" });
  assertFits({ legs: data.legs, match_minutes: data.matchMinutes, break_minutes: data.breakMinutes, starts_at: startsAt, ends_at: endsAt }, data.teams.length);
  const tournament = await uniqueTeamName(() =>
    transaction(async (client) => {
      const usedCredit = await requirePass(client, organizer, "TOURNAMENT");
      const { rows } = await client.query<{ id: string; slug: string }>(
        `INSERT INTO tournaments (organizer_id, slug, name, venue, address, district, maps_url, field_label, court_label,
                                  starts_at, ends_at, legs, match_minutes, break_minutes, used_credit)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id, slug`,
        [
          organizer.id, eventSlug(data.name), data.name, data.venue, data.address, data.district, data.mapsUrl, data.fieldLabel,
          data.courtLabel, startsAt, endsAt, data.legs, data.matchMinutes, data.breakMinutes, usedCredit,
        ],
      );
      const created = rows[0]!;
      await client.query(
        `INSERT INTO tournament_teams (tournament_id, position, name, logo, logo_mime)
         SELECT $1, t.ord, t.name, src.logo, src.logo_mime
           FROM unnest($2::text[], $3::uuid[]) WITH ORDINALITY AS t(name, source, ord)
           LEFT JOIN (SELECT s.id, s.logo, s.logo_mime FROM tournament_teams s JOIN tournaments o ON o.id = s.tournament_id AND o.organizer_id = $4) src
             ON src.id = t.source`,
        [created.id, data.teams, data.teams.map((_, i) => data.logosFrom[i] ?? null), organizer.id],
      );
      await generateMatches(client, created.id, data.legs);
      // Los ids van en el orden en que se escribieron: el formulario sube después el logo de cada uno.
      const teams = await client.query<{ id: string }>(`SELECT id FROM tournament_teams WHERE tournament_id = $1 ORDER BY position`, [created.id]);
      return { ...created, teams: teams.rows.map((t) => t.id) };
    }),
  );
  await trackAction("torneo_creado");
  return tournament;
}

export async function updateTournament(organizerId: string, tournamentId: string, input: unknown) {
  assertUuid(tournamentId, "El torneo");
  const data = parse(tournamentUpdateSchema, input);
  const { startsAt, endsAt } = toTimes(data.date, data.startTime, data.endTime);
  return transaction(async (client) => {
    const { tournament, teams, played } = await lockOwned(client, organizerId, tournamentId);
    if (data.legs !== tournament.legs) assertNoResults(played);
    assertFits({ legs: data.legs, match_minutes: data.matchMinutes, break_minutes: data.breakMinutes, starts_at: startsAt, ends_at: endsAt }, teams);
    await client.query(
      `UPDATE tournaments SET name=$2, venue=$3, address=$4, district=$5, maps_url=$6, field_label=$7, court_label=$8,
              starts_at=$9, ends_at=$10, legs=$11, match_minutes=$12, break_minutes=$13 WHERE id = $1`,
      [
        tournamentId, data.name, data.venue, data.address, data.district, data.mapsUrl, data.fieldLabel, data.courtLabel,
        startsAt, endsAt, data.legs, data.matchMinutes, data.breakMinutes,
      ],
    );
    if (data.legs !== tournament.legs) await generateMatches(client, tournamentId, data.legs);
    return { id: tournamentId, slug: tournament.slug };
  });
}

export async function deleteTournament(organizerId: string, tournamentId: string) {
  assertUuid(tournamentId, "El torneo");
  await transaction(async (client) => {
    const { rows } = await client.query<DeletedItem & { refund: boolean }>(
      `DELETE FROM tournaments WHERE id = $1 AND organizer_id = $2 RETURNING name, venue, starts_at, ends_at, used_credit AND starts_at > now() AS refund`,
      [tournamentId, organizerId],
    );
    if (!rows.length) throw notFound("El torneo");
    await rememberDeleted(client, organizerId, "TOURNAMENT", rows[0]!);
    if (rows[0]!.refund) await refundPass(client, organizerId, "TOURNAMENT");
  });
}

export async function addTeam(organizerId: string, tournamentId: string, rawName: unknown, logo?: Image) {
  assertUuid(tournamentId, "El torneo");
  const name = parse(teamNameSchema, rawName);
  return uniqueTeamName(() =>
    transaction(async (client) => {
      const { tournament, teams, played } = await lockOwned(client, organizerId, tournamentId);
      assertNoResults(played);
      if (teams >= MAX_TEAMS) throw invalidState(`Máximo ${MAX_TEAMS} equipos por torneo.`);
      assertFits(tournament, teams + 1);
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO tournament_teams (tournament_id, position, name, logo, logo_mime)
         SELECT $1, COALESCE(max(position), 0) + 1, $2, $3, $4 FROM tournament_teams WHERE tournament_id = $1 RETURNING id`,
        [tournamentId, name, logo?.buffer ?? null, logo?.mime ?? null],
      );
      await generateMatches(client, tournamentId, tournament.legs);
      return rows[0]!;
    }),
  );
}

/** Torneo propio al que pertenece un equipo o partido. */
async function ownerTournament(table: "tournament_teams" | "tournament_matches", organizerId: string, id: string, label: string) {
  assertUuid(id, label);
  const row = await queryOne<{ tournament_id: string }>(
    `SELECT x.tournament_id FROM ${table} x JOIN tournaments t ON t.id = x.tournament_id WHERE x.id = $1 AND t.organizer_id = $2`,
    [id, organizerId],
  );
  if (!row) throw notFound(label);
  return row.tournament_id;
}

/** logo: undefined conserva el actual, null lo quita. */
export async function updateTeam(organizerId: string, teamId: string, rawName: unknown, logo: Image | null | undefined) {
  const name = parse(teamNameSchema, rawName);
  await ownerTournament("tournament_teams", organizerId, teamId, "El equipo");
  await uniqueTeamName(() =>
    query(
      `UPDATE tournament_teams SET name = $2, logo = CASE WHEN $3 THEN $4::bytea ELSE logo END,
              logo_mime = CASE WHEN $3 THEN $5 ELSE logo_mime END WHERE id = $1`,
      [teamId, name, logo !== undefined, logo?.buffer ?? null, logo?.mime ?? null],
    ),
  );
}

export async function removeTeam(organizerId: string, teamId: string) {
  const tournamentId = await ownerTournament("tournament_teams", organizerId, teamId, "El equipo");
  await transaction(async (client) => {
    const { tournament, teams, played } = await lockOwned(client, organizerId, tournamentId);
    assertNoResults(played);
    if (teams <= 2) throw invalidState("Un torneo necesita al menos 2 equipos.");
    await client.query(`DELETE FROM tournament_teams WHERE id = $1`, [teamId]);
    await generateMatches(client, tournamentId, tournament.legs);
  });
}

/** Registra o borra el resultado, o cambia el orden del partido. */
export async function updateMatch(organizerId: string, matchId: string, input: unknown) {
  const data = parse(matchSchema, input);
  const tournamentId = await ownerTournament("tournament_matches", organizerId, matchId, "El partido");
  await transaction(async (client) => {
    const { tournament, teams } = await lockOwned(client, organizerId, tournamentId);
    if ("move" in data) {
      const up = data.move === "up";
      const { rows } = await client.query<{ id: string; seq: number; other: string | null; other_seq: number }>(
        `SELECT m.id, m.seq, o.id AS other, o.seq AS other_seq FROM tournament_matches m
           LEFT JOIN LATERAL (SELECT id, seq FROM tournament_matches n
              WHERE n.tournament_id = m.tournament_id AND n.seq ${up ? "<" : ">"} m.seq ORDER BY n.seq ${up ? "DESC" : "ASC"} LIMIT 1) o ON true
          WHERE m.id = $1`,
        [matchId],
      );
      const row = rows[0];
      if (!row) throw notFound("El partido");
      if (!row.other) return;
      await client.query(`UPDATE tournament_matches SET seq = CASE id WHEN $1 THEN $3::smallint ELSE $4::smallint END WHERE id IN ($1, $2)`, [
        row.id, row.other, row.other_seq, row.seq,
      ]);
      return;
    }
    if ("live" in data) {
      if (data.live === "start") {
        // Un solo partido en vivo a la vez: el anterior queda terminado.
        await client.query(`UPDATE tournament_matches SET live = false WHERE tournament_id = $1 AND live`, [tournamentId]);
        await client.query(
          `UPDATE tournament_matches SET live = true, home_goals = COALESCE(home_goals, 0), away_goals = COALESCE(away_goals, 0) WHERE id = $1`,
          [matchId],
        );
        // El partido empieza ahora: el horario se corre para que los siguientes queden bien.
        const { rows } = await client.query<{ index: number }>(
          `SELECT count(*)::int AS index FROM tournament_matches WHERE tournament_id = $1 AND seq < (SELECT seq FROM tournament_matches WHERE id = $2)`,
          [tournamentId, matchId],
        );
        const scheduled = matchStart(tournament.starts_at, rows[0]!.index, planFor(tournament, teams).minutes, tournament.break_minutes);
        const delay = Math.max(-240, Math.min(240, Math.round((Date.now() - scheduled.getTime()) / 60_000)));
        await client.query(`UPDATE tournaments SET delay_minutes = $2 WHERE id = $1`, [tournamentId, delay]);
      } else {
        await client.query(`UPDATE tournament_matches SET live = false WHERE id = $1`, [matchId]);
      }
      return;
    }
    if ("goal" in data) {
      const side = data.goal === "home" ? "home_goals" : "away_goals";
      const other = data.goal === "home" ? "away_goals" : "home_goals";
      const { rowCount } = await client.query(
        `UPDATE tournament_matches SET ${side} = GREATEST(COALESCE(${side}, 0) + $2, 0), ${other} = COALESCE(${other}, 0) WHERE id = $1 AND live`,
        [matchId, data.delta],
      );
      if (!rowCount) throw invalidState("Primero pulsa «Empezar» en este partido.");
      return;
    }
    // Guardar el resultado a mano lo deja como terminado.
    const result = await client.query(`UPDATE tournament_matches SET home_goals = $2, away_goals = $3, live = false WHERE id = $1`, [
      matchId,
      data.homeGoals,
      data.awayGoals,
    ]);
    if (!result.rowCount) throw notFound("El partido");
  });
}

/** Horario en vivo: atrasar o adelantar, «empieza ahora», volver a la hora original o reiniciar los resultados. */
export async function updateSchedule(organizerId: string, tournamentId: string, input: unknown, now = new Date()) {
  assertUuid(tournamentId, "El torneo");
  const data = parse(scheduleSchema, input);
  return transaction(async (client) => {
    const { tournament: t, teams } = await lockOwned(client, organizerId, tournamentId);
    let delay = t.delay_minutes;
    if ("shift" in data) delay += data.shift;
    if ("onTime" in data) delay = 0;
    if ("resetResults" in data) {
      await client.query(`UPDATE tournament_matches SET home_goals = NULL, away_goals = NULL, live = false WHERE tournament_id = $1`, [tournamentId]);
      delay = 0;
    }
    if ("startNow" in data) {
      // El próximo partido sin terminar empieza ahora: todo el horario se corre.
      const { rows } = await client.query<{ index: number | null; total: number }>(
        `SELECT (SELECT i.index FROM (SELECT (row_number() OVER (ORDER BY seq) - 1)::int AS index, home_goals, live
                                         FROM tournament_matches WHERE tournament_id = $1) i
                  WHERE i.home_goals IS NULL OR i.live ORDER BY i.index LIMIT 1) AS index,
                (SELECT count(*)::int FROM tournament_matches WHERE tournament_id = $1) AS total`,
        [tournamentId],
      );
      const index = rows[0]!.index ?? Math.max(rows[0]!.total - 1, 0);
      const { minutes } = planFor(t, teams);
      const scheduled = matchStart(t.starts_at, index, minutes, t.break_minutes);
      delay = Math.round((now.getTime() - scheduled.getTime()) / 60_000);
    }
    delay = Math.max(-240, Math.min(240, delay));
    await client.query(`UPDATE tournaments SET delay_minutes = $2 WHERE id = $1`, [tournamentId, delay]);
    return { delay };
  });
}

async function withDetail(tournament: TournamentRow): Promise<TournamentDetail> {
  const [teams, matches] = await Promise.all([
    query<TeamRow>(`SELECT id, name, position, octet_length(logo) AS logo_v FROM tournament_teams WHERE tournament_id = $1 ORDER BY position`, [tournament.id]),
    query<MatchRow>(
      `SELECT id, leg, home_team_id, away_team_id, home_goals, away_goals, live FROM tournament_matches WHERE tournament_id = $1 ORDER BY seq`,
      [tournament.id],
    ),
  ]);
  return { tournament, teams, matches };
}

export async function getOwnedTournament(organizerId: string, tournamentId: string) {
  assertUuid(tournamentId, "El torneo");
  const row = await queryOne<TournamentRow>(`SELECT ${COLUMNS} FROM tournaments WHERE id = $1 AND organizer_id = $2`, [tournamentId, organizerId]);
  if (!row) throw notFound("El torneo");
  return withDetail(row);
}

export async function getPublicTournament(slug: string): Promise<TournamentDetail | null> {
  if (!/^[a-z0-9-]{3,90}$/.test(slug)) return null;
  const row = await queryOne<TournamentRow>(`SELECT ${COLUMNS} FROM tournaments WHERE slug = $1`, [slug]);
  return row ? withDetail(row) : null;
}

export interface TournamentListItem extends TournamentRow {
  teams: number;
  matches: number;
  played: number;
  created_at: Date;
}

export async function listTournaments(organizerId: string) {
  const rows = await query<TournamentListItem>(
    `SELECT ${COLUMNS}, created_at,
            (SELECT count(*) FROM tournament_teams x WHERE x.tournament_id = t.id)::int AS teams,
            (SELECT count(*) FROM tournament_matches x WHERE x.tournament_id = t.id)::int AS matches,
            (SELECT count(*) FROM tournament_matches x WHERE x.tournament_id = t.id AND x.home_goals IS NOT NULL AND NOT x.live)::int AS played
       FROM tournaments t WHERE organizer_id = $1 ORDER BY starts_at DESC LIMIT 60`,
    [organizerId],
  );
  const now = Date.now();
  return { upcoming: rows.filter((t) => t.ends_at.getTime() > now).reverse(), past: rows.filter((t) => t.ends_at.getTime() <= now) };
}

/** Logo de un equipo de torneo o de versus. */
export async function getTeamLogo(teamId: string) {
  assertUuid(teamId, "El logo");
  const row = await queryOne<{ logo: Buffer; logo_mime: string }>(
    `SELECT logo, logo_mime FROM tournament_teams WHERE id = $1 AND logo IS NOT NULL
      UNION ALL SELECT logo, logo_mime FROM event_teams WHERE id = $1 AND logo IS NOT NULL LIMIT 1`,
    [teamId],
  );
  if (!row) throw notFound("El logo");
  return row;
}

/** Todo lo que cambia mientras se juega, listo para enviarse al navegador. */
export interface LiveSnapshot {
  teams: TeamRow[];
  matches: MatchRow[];
  minutes: number;
  delayMinutes: number;
}

export const liveSnapshot = ({ tournament, teams, matches }: TournamentDetail): LiveSnapshot => ({
  teams,
  matches,
  minutes: planFor(tournament, teams.length).minutes,
  delayMinutes: tournament.delay_minutes,
});
