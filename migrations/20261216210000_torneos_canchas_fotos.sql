-- Ubicación en Google Maps, campo/cancha, modalidad y foto de la cancha en los eventos.
ALTER TABLE events
  ADD COLUMN maps_url    varchar(500) CHECK (maps_url ~ '^https://'),
  ADD COLUMN field_label varchar(20),
  ADD COLUMN court_label varchar(20),
  ADD COLUMN modality    varchar(3) CHECK (modality IN ('F5', 'F6', 'F7', 'F8', 'F11')),
  ADD COLUMN photo       bytea CHECK (photo IS NULL OR octet_length(photo) <= 300000),
  ADD COLUMN photo_mime  varchar(20);

-- Explorador público de eventos.
CREATE INDEX events_open_starts_idx ON events (starts_at) WHERE status = 'OPEN';
-- Limpieza de capturas: solo recorre los pagos que aún tienen imagen.
CREATE INDEX registrations_receipt_idx ON registrations (event_id) WHERE receipt IS NOT NULL;

-- Torneos: todos contra todos, solo ida (legs = 1) o ida y vuelta (legs = 2).
-- La tabla de posiciones y la hora de cada partido se calculan al vuelo, no se guardan.
CREATE TABLE tournaments (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id   uuid NOT NULL REFERENCES organizers(id) ON DELETE CASCADE,
  slug           varchar(90) NOT NULL UNIQUE,
  name           varchar(80) NOT NULL,
  venue          varchar(80) NOT NULL,
  address        varchar(120),
  district       varchar(60),
  maps_url       varchar(500) CHECK (maps_url ~ '^https://'),
  field_label    varchar(20),
  court_label    varchar(20),
  -- Reserva de la cancha.
  starts_at      timestamptz NOT NULL,
  ends_at        timestamptz NOT NULL,
  legs           smallint NOT NULL DEFAULT 1 CHECK (legs IN (1, 2)),
  -- NULL = automático, según la cantidad de equipos y la reserva.
  match_minutes  smallint CHECK (match_minutes BETWEEN 3 AND 120),
  break_minutes  smallint NOT NULL DEFAULT 1 CHECK (break_minutes BETWEEN 0 AND 30),
  created_at     timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);
CREATE INDEX tournaments_organizer_starts_idx ON tournaments (organizer_id, starts_at DESC);

CREATE TABLE tournament_teams (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id  uuid NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  position       smallint NOT NULL,
  name           varchar(40) NOT NULL,
  logo           bytea CHECK (logo IS NULL OR octet_length(logo) <= 60000),
  logo_mime      varchar(20)
);
CREATE UNIQUE INDEX tournament_teams_name_unique ON tournament_teams (tournament_id, lower(name));

CREATE TABLE tournament_matches (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id  uuid NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  seq            smallint NOT NULL,
  leg            smallint NOT NULL,
  home_team_id   uuid NOT NULL REFERENCES tournament_teams(id) ON DELETE CASCADE,
  away_team_id   uuid NOT NULL REFERENCES tournament_teams(id) ON DELETE CASCADE,
  home_goals     smallint CHECK (home_goals BETWEEN 0 AND 99),
  away_goals     smallint CHECK (away_goals BETWEEN 0 AND 99),
  CHECK (home_team_id <> away_team_id),
  CHECK ((home_goals IS NULL) = (away_goals IS NULL))
);
CREATE INDEX tournament_matches_tournament_idx ON tournament_matches (tournament_id, seq);

-- Sin políticas: la API de datos automática de Amplify no expone estas tablas.
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_matches ENABLE ROW LEVEL SECURITY;
