-- Equipos en los eventos, arqueros, jugadores agregados a mano, torneos en vivo y días de prueba
-- configurables. Solo agrega columnas o relaja restricciones: los datos actuales siguen valiendo.

-- Jugadores agregados a mano por quien organiza (le pagaron directo): sin captura ni número de operación.
ALTER TABLE registrations DROP CONSTRAINT registrations_method_check;
ALTER TABLE registrations ALTER COLUMN method TYPE varchar(6);
ALTER TABLE registrations ADD CONSTRAINT registrations_method_check CHECK (method IN ('YAPE', 'PLIN', 'MANUAL'));
ALTER TABLE registrations ALTER COLUMN operation_number DROP NOT NULL;
ALTER TABLE registrations ALTER COLUMN terms_accepted_at DROP NOT NULL;
ALTER TABLE registrations ADD CONSTRAINT registrations_manual_check
  CHECK ((method = 'MANUAL') = (operation_number IS NULL));

-- Arqueros del pago: posiciones en la lista (0 = quien pagó, 1.. = sus invitados).
ALTER TABLE registrations ADD COLUMN keepers smallint[] NOT NULL DEFAULT '{}';

-- Equipos del evento (2 por defecto). Un equipo «completo» ya pagó por fuera: sus cupos quedan reservados.
CREATE TABLE event_teams (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id  uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  position  smallint NOT NULL CHECK (position BETWEEN 1 AND 8),
  name      varchar(40),
  full_paid boolean NOT NULL DEFAULT false,
  UNIQUE (event_id, position)
);
ALTER TABLE event_teams ENABLE ROW LEVEL SECURITY;

-- Cupos reservados por los equipos completos (se recalcula al guardar el evento).
ALTER TABLE events ADD COLUMN reserved_spots smallint NOT NULL DEFAULT 0 CHECK (reserved_spots >= 0);

-- Torneos en vivo: atraso del horario y partido que se está jugando.
ALTER TABLE tournaments ADD COLUMN delay_minutes smallint NOT NULL DEFAULT 0 CHECK (delay_minutes BETWEEN -240 AND 240);
ALTER TABLE tournament_matches ADD COLUMN live boolean NOT NULL DEFAULT false;
ALTER TABLE tournament_matches ADD CONSTRAINT tournament_matches_live_check CHECK (NOT live OR home_goals IS NOT NULL);

-- Días de prueba gratis para las cuentas nuevas (null = valor de TRIAL_DAYS).
ALTER TABLE app_settings ADD COLUMN trial_days smallint CHECK (trial_days BETWEEN 0 AND 365);
