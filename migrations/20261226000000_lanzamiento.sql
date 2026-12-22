-- Lanzamiento: 15 días de prueba, precios más bajos, métricas propias y registro de errores.

-- Cuentas nuevas: 15 días gratis. Quien ya está en prueba conserva los días que se le prometieron.
ALTER TABLE app_settings ALTER COLUMN trial_days SET DEFAULT 15;
UPDATE app_settings SET trial_days = 15;

-- Precios de lanzamiento. Solo cambian los que siguen en el valor original.
ALTER TABLE app_settings ALTER COLUMN price_month_cents SET DEFAULT 1500;
ALTER TABLE app_settings ALTER COLUMN price_event_cents SET DEFAULT 400;
ALTER TABLE app_settings ALTER COLUMN price_tournament_cents SET DEFAULT 1000;
UPDATE app_settings SET price_month_cents = 1500 WHERE price_month_cents = 2900;
UPDATE app_settings SET price_event_cents = 400 WHERE price_event_cents = 600;
UPDATE app_settings SET price_tournament_cents = 1000 WHERE price_tournament_cents = 1900;

-- Contadores por día (hora de Lima). Sin datos personales: cuántas veces pasó cada cosa.
-- total suma milisegundos cuando name = 'load', para sacar el promedio.
CREATE TABLE metric_counts (
  day    date NOT NULL,
  name   varchar(20) NOT NULL,
  dim    varchar(40) NOT NULL,
  count  integer NOT NULL DEFAULT 0,
  total  bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (day, name, dim)
);

-- Visitantes únicos por día. visitor es una huella que cambia cada día: no permite seguir a nadie. Se borra a los 90 días.
CREATE TABLE metric_visits (
  day      date NOT NULL,
  visitor  char(16) NOT NULL,
  PRIMARY KEY (day, visitor)
);

-- Días en que cada organizador usó su panel: activos y retención.
CREATE TABLE organizer_activity (
  day           date NOT NULL,
  organizer_id  uuid NOT NULL REFERENCES organizers(id) ON DELETE CASCADE,
  PRIMARY KEY (day, organizer_id)
);
CREATE INDEX organizer_activity_organizer_idx ON organizer_activity (organizer_id, day);

-- Errores agrupados: el mismo error suma en su fila. Se borran 30 días después de la última vez.
CREATE TABLE app_errors (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fingerprint  char(16) NOT NULL UNIQUE,
  source       varchar(10) NOT NULL CHECK (source IN ('SERVER', 'BROWSER')),
  message      varchar(300) NOT NULL,
  path         varchar(120) NOT NULL,
  count        integer NOT NULL DEFAULT 1,
  resolved     boolean NOT NULL DEFAULT false,
  first_at     timestamptz NOT NULL DEFAULT now(),
  last_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX app_errors_last_idx ON app_errors (last_at DESC);

ALTER TABLE metric_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE metric_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizer_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_errors ENABLE ROW LEVEL SECURITY;
