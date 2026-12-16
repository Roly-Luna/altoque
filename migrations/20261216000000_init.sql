-- Al Toque — esquema inicial (mínimo, para reducir almacenamiento y costo).
-- Formato de AWS Amplify: SQL plano, sin COMMIT; cada archivo corre en su propia transacción.
-- Solo 3 tablas: organizadoras, eventos y pagos. Los participantes NO tienen cuenta.

-- Organizadoras (las únicas que crean cuenta, con Google).
CREATE TABLE organizers (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  google_sub       varchar(64)  NOT NULL UNIQUE,
  email            varchar(254) NOT NULL UNIQUE CHECK (email = lower(email)),
  name             varchar(80)  NOT NULL,
  -- Datos de cobro que ven los participantes al pagar.
  holder_name      varchar(80),
  yape_phone       char(9) CHECK (yape_phone ~ '^9[0-9]{8}$'),
  plin_phone       char(9) CHECK (plin_phone ~ '^9[0-9]{8}$'),
  qr_image         bytea CHECK (qr_image IS NULL OR octet_length(qr_image) <= 300000),
  qr_mime          varchar(20),
  -- Prueba gratuita de 1 mes (aún no se cobra).
  trial_ends_at    timestamptz NOT NULL,
  -- Subir este número invalida todas las sesiones abiertas.
  session_version  integer NOT NULL DEFAULT 1,
  created_at       timestamptz NOT NULL DEFAULT now()
);

-- Eventos (pichangas). Se reutilizan copiando sus datos a una nueva fecha.
CREATE TABLE events (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id   uuid NOT NULL REFERENCES organizers(id) ON DELETE CASCADE,
  slug           varchar(90) NOT NULL UNIQUE,
  name           varchar(80) NOT NULL,
  venue          varchar(80) NOT NULL,
  address        varchar(120),
  district       varchar(60),
  starts_at      timestamptz NOT NULL,
  ends_at        timestamptz NOT NULL,
  price_cents    integer NOT NULL CHECK (price_cents BETWEEN 100 AND 100000),
  capacity       smallint NOT NULL CHECK (capacity BETWEEN 2 AND 200),
  notes          varchar(500),
  status         varchar(10) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED', 'CANCELED')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);
CREATE INDEX events_organizer_starts_idx ON events (organizer_id, starts_at DESC);

-- Pagos: una fila por pago enviado. Un pago puede cubrir varios cupos (invitados).
-- No hay reservas: el cupo solo existe si se envió el comprobante.
CREATE TABLE registrations (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id          uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  organizer_id      uuid NOT NULL REFERENCES organizers(id) ON DELETE CASCADE,
  code              char(10) NOT NULL UNIQUE,
  payer_name        varchar(80) NOT NULL,
  doc_type          varchar(10) NOT NULL CHECK (doc_type IN ('DNI', 'CE', 'PASAPORTE')),
  doc_number        varchar(12) NOT NULL,
  spots             smallint NOT NULL CHECK (spots BETWEEN 1 AND 10),
  guest_names       varchar(60)[] NOT NULL DEFAULT '{}',
  amount_cents      integer NOT NULL CHECK (amount_cents > 0),
  method            varchar(5) NOT NULL CHECK (method IN ('YAPE', 'PLIN')),
  operation_number  varchar(24) NOT NULL,
  -- Captura comprimida en el navegador (~100 KB). Se borra 30 días después del evento.
  receipt           bytea CHECK (receipt IS NULL OR octet_length(receipt) <= 900000),
  receipt_mime      varchar(20),
  status            varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reject_reason     varchar(160),
  terms_accepted_at timestamptz NOT NULL,
  reviewed_at       timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CHECK (cardinality(guest_names) = spots - 1),
  CHECK (status <> 'REJECTED' OR reviewed_at IS NOT NULL)
);
CREATE INDEX registrations_event_status_idx ON registrations (event_id, status);
CREATE INDEX registrations_organizer_created_idx ON registrations (organizer_id, created_at DESC);
-- Un mismo número de operación no puede usarse dos veces con la misma organizadora (anti-fraude).
CREATE UNIQUE INDEX registrations_operation_unique ON registrations (organizer_id, method, operation_number);

-- La API de datos automática de Amplify no debe exponer estas tablas:
-- RLS activo y sin políticas = sin acceso para anon/authenticated. La app usa su conexión directa.
ALTER TABLE organizers ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE registrations ENABLE ROW LEVEL SECURITY;
