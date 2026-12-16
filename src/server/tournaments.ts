import "server-only";
import { isUniqueViolation, query, queryOne, transaction, type Client } from "./db";
import { AppError, invalidState, notFound } from "./errors";
import { assertActivePlan } from "./events";
import { eventSlug } from "./ids";
import { readImage } from "./images";
import { assertUuid, parse } from "./validate";
import type { Organizer } from "./session";
import { addDays, limaDateTime, minutesBetween, toLimaParts, toTimes } from "@/lib/format";
import { MAX_TEAMS, planProblem, planTournament, roundRobin } from "@/lib/tournament";
import { matchSchema, publicFiltersSchema, teamNameSchema, tournamentSchema, tournamentUpdateSchema } from "@/lib/validators";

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
}

export interface TeamRow {
  id: string;
  name: string;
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
}

export interface TournamentDetail {
  tournament: TournamentRow;
  teams: TeamRow[];
  matches: MatchRow[];
}

type Image = { buffer: Buffer; mime: string };
type Settings = Pick<TournamentRow, "legs" | "match_minutes" | "break_minutes" | "starts_at" | "ends_at">;

const COLUMNS = `id, organizer_id, slug, name, venue, address, district, maps_url, field_label, court_label,
  starts_at, ends_at, legs, match_minutes, break_minutes`;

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
  assertActivePlan(organizer);
  const data = parse(tournamentSchema, input);
  const { startsAt, endsAt } = toTimes(data.date, data.startTime, data.endTime);
  if (startsAt <= new Date()) throw new AppError("VALIDATION_ERROR", "La fecha y hora deben ser futuras.", { date: "Elige una fecha futura" });
  assertFits({ legs: data.legs, match_minutes: data.matchMinutes, break_minutes: data.breakMinutes, starts_at: startsAt, ends_at: endsAt }, data.teams.length);
  return uniqueTeamName(() =>
    transaction(async (client) => {
      const { rows } = await client.query<{ id: string; slug: string }>(
        `INSERT INTO tournaments (organizer_id, slug, name, venue, address, district, maps_url, field_label, court_label,
                                  starts_at, ends_at, legs, match_minutes, break_minutes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id, slug`,
        [
          organizer.id, eventSlug(data.name), data.name, data.venue, data.address, data.district, data.mapsUrl, data.fieldLabel,
          data.courtLabel, startsAt, endsAt, data.legs, data.matchMinutes, data.breakMinutes,
        ],
      );
      const created = rows[0]!;
      await client.query(
        `INSERT INTO tournament_teams (tournament_id, position, name)
         SELECT $1, t.ord, t.name FROM unnest($2::text[]) WITH ORDINALITY AS t(name, ord)`,
        [created.id, data.teams],
      );
      await generateMatches(client, created.id, data.legs);
      return created;
    }),
  );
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
  const rows = await query(`DELETE FROM tournaments WHERE id = $1 AND organizer_id = $2 RETURNING id`, [tournamentId, organizerId]);
  if (!rows.length) throw notFound("El torneo");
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
    await lockOwned(client, organizerId, tournamentId);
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
    const result = await client.query(`UPDATE tournament_matches SET home_goals = $2, away_goals = $3 WHERE id = $1`, [matchId, data.homeGoals, data.awayGoals]);
    if (!result.rowCount) throw notFound("El partido");
  });
}

async function withDetail(tournament: TournamentRow): Promise<TournamentDetail> {
  const [teams, matches] = await Promise.all([
    query<TeamRow>(`SELECT id, name, octet_length(logo) AS logo_v FROM tournament_teams WHERE tournament_id = $1 ORDER BY position`, [tournament.id]),
    query<MatchRow>(
      `SELECT id, leg, home_team_id, away_team_id, home_goals, away_goals FROM tournament_matches WHERE tournament_id = $1 ORDER BY seq`,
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
}

export type ListedTournament = Pick<TournamentListItem,
  "id" | "slug" | "name" | "venue" | "district" | "starts_at" | "ends_at" | "teams" | "matches"
>;

export async function listPublicTournaments(rawFilters: unknown, now = new Date()) {
  const { q, district, when } = publicFiltersSchema.parse(rawFilters);
  const like = q ? `%${q.replace(/[\\%_]/g, "\\$&")}%` : null;
  const today = toLimaParts(now).date;
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const start = when === "weekend" ? (weekday === 0 ? -1 : 6 - weekday) : 0;
  const days = when === "weekend" ? 2 : when === "week" ? 7 : 1;
  const midnight = (offset: number) => limaDateTime(addDays(today, offset), "00:00");
  const [tournaments, districts] = await Promise.all([
    query<ListedTournament>(
      `SELECT t.id, t.slug, t.name, t.venue, t.district, t.starts_at, t.ends_at,
              (SELECT count(*) FROM tournament_teams WHERE tournament_id = t.id)::int AS teams,
              (SELECT count(*) FROM tournament_matches WHERE tournament_id = t.id)::int AS matches
         FROM tournaments t
        WHERE t.ends_at > $1
          AND ($2::text IS NULL OR t.name ILIKE $2 OR t.venue ILIKE $2 OR t.district ILIKE $2)
          AND ($3::text IS NULL OR lower(t.district) = lower($3))
          AND ($4::timestamptz IS NULL OR t.starts_at >= $4)
          AND ($5::timestamptz IS NULL OR t.starts_at < $5)
        ORDER BY t.starts_at, t.id LIMIT 60`,
      [now, like, district || null, when ? midnight(start) : null, when ? midnight(start + days) : null],
    ),
    query<{ district: string }>(
      `SELECT min(district) AS district FROM tournaments WHERE ends_at > $1 AND district IS NOT NULL
       GROUP BY lower(district) ORDER BY 1 LIMIT 60`, [now],
    ),
  ]);
  return { tournaments, districts: districts.map((row) => row.district) };
}

export async function listTournaments(organizerId: string) {
  const rows = await query<TournamentListItem>(
    `SELECT ${COLUMNS},
            (SELECT count(*) FROM tournament_teams x WHERE x.tournament_id = t.id)::int AS teams,
            (SELECT count(*) FROM tournament_matches x WHERE x.tournament_id = t.id)::int AS matches,
            (SELECT count(*) FROM tournament_matches x WHERE x.tournament_id = t.id AND x.home_goals IS NOT NULL)::int AS played
       FROM tournaments t WHERE organizer_id = $1 ORDER BY starts_at DESC LIMIT 60`,
    [organizerId],
  );
  const now = Date.now();
  return { upcoming: rows.filter((t) => t.ends_at.getTime() > now).reverse(), past: rows.filter((t) => t.ends_at.getTime() <= now) };
}

export async function getTeamLogo(teamId: string) {
  assertUuid(teamId, "El logo");
  const row = await queryOne<{ logo: Buffer; logo_mime: string }>(`SELECT logo, logo_mime FROM tournament_teams WHERE id = $1 AND logo IS NOT NULL`, [teamId]);
  if (!row) throw notFound("El logo");
  return row;
}
