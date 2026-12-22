-- Jugador que quien organiza anota a mano y todavía no paga: no ocupa cupo, quien paga tiene prioridad.
ALTER TABLE registrations DROP CONSTRAINT registrations_status_check;
ALTER TABLE registrations ADD CONSTRAINT registrations_status_check CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'UNPAID'));
ALTER TABLE registrations ADD CONSTRAINT registrations_unpaid_check CHECK (status <> 'UNPAID' OR method = 'MANUAL');
-- Equipo de cada jugador del pago (0 = sin equipo): posición 1 = quien pagó, 2.. = sus invitados.
ALTER TABLE registrations ADD COLUMN team_slots smallint[] NOT NULL DEFAULT '{}';

-- Otros servicios que incluye el versus, y funciones que quien organiza prende o apaga.
ALTER TABLE events ADD COLUMN extras varchar(30)[] NOT NULL DEFAULT '{}';
ALTER TABLE events ADD COLUMN show_score boolean NOT NULL DEFAULT false;
ALTER TABLE events ADD COLUMN show_lineup boolean NOT NULL DEFAULT false;

ALTER TABLE event_teams ADD COLUMN logo bytea CHECK (logo IS NULL OR octet_length(logo) <= 60000);
ALTER TABLE event_teams ADD COLUMN logo_mime varchar(20);
ALTER TABLE event_teams ADD COLUMN score smallint NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 99);
