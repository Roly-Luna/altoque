-- Cuentas con correo y contraseña, planes pagados por Yape/Plin y ajustes de la empresa.

-- La contraseña NO está aquí: la guarda (con hash y sal) la autenticación administrada de Amplify,
-- en esta misma base de datos. Aquí solo queda el id de ese usuario.
-- password_hash es de una versión anterior (20261216230000_accounts): ya no se usa para entrar. Quien tenga
-- una cuenta así se registra de nuevo con el mismo correo, lo confirma y recupera sus eventos.
ALTER TABLE organizers DROP CONSTRAINT account_method;
ALTER TABLE organizers ADD COLUMN auth_user_id varchar(64) UNIQUE;
ALTER TABLE organizers ADD CONSTRAINT organizers_identity_check
  CHECK (google_sub IS NOT NULL OR auth_user_id IS NOT NULL OR password_hash IS NOT NULL);

-- Plan: mensual (ilimitado hasta paid_until) o pases sueltos para crear un evento o un torneo.
ALTER TABLE organizers ADD COLUMN paid_until timestamptz;
ALTER TABLE organizers ADD COLUMN event_credits smallint NOT NULL DEFAULT 0 CHECK (event_credits >= 0);
ALTER TABLE organizers ADD COLUMN tournament_credits smallint NOT NULL DEFAULT 0 CHECK (tournament_credits >= 0);
-- Si se elimina antes de jugarse, el pase se devuelve.
ALTER TABLE events ADD COLUMN used_credit boolean NOT NULL DEFAULT false;
ALTER TABLE tournaments ADD COLUMN used_credit boolean NOT NULL DEFAULT false;

-- Ajustes de la empresa: una sola fila. Los edita la cuenta dueña (OWNER_EMAILS) en /admin.
CREATE TABLE app_settings (
  id                      smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  holder_name             varchar(80),
  yape_phone              char(9) CHECK (yape_phone ~ '^9[0-9]{8}$'),
  plin_phone              char(9) CHECK (plin_phone ~ '^9[0-9]{8}$'),
  qr_image                bytea CHECK (qr_image IS NULL OR octet_length(qr_image) <= 300000),
  qr_mime                 varchar(20),
  price_month_cents       integer NOT NULL DEFAULT 2900 CHECK (price_month_cents BETWEEN 100 AND 100000),
  price_event_cents       integer NOT NULL DEFAULT 600 CHECK (price_event_cents BETWEEN 100 AND 100000),
  price_tournament_cents  integer NOT NULL DEFAULT 1900 CHECK (price_tournament_cents BETWEEN 100 AND 100000),
  -- Respaldo para firmar sesiones si falta la variable AUTH_SECRET.
  session_secret          varchar(64)
);
INSERT INTO app_settings (id) VALUES (1);

-- Pagos de los organizadores a Al Toque. Los aprueba a mano la cuenta dueña.
CREATE TABLE subscription_payments (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id      uuid NOT NULL REFERENCES organizers(id) ON DELETE CASCADE,
  plan              varchar(10) NOT NULL CHECK (plan IN ('MONTH', 'EVENT', 'TOURNAMENT')),
  amount_cents      integer NOT NULL CHECK (amount_cents > 0),
  method            varchar(5) NOT NULL CHECK (method IN ('YAPE', 'PLIN')),
  operation_number  varchar(24) NOT NULL,
  receipt           bytea CHECK (receipt IS NULL OR octet_length(receipt) <= 900000),
  receipt_mime      varchar(20),
  status            varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reject_reason     varchar(160),
  created_at        timestamptz NOT NULL DEFAULT now(),
  reviewed_at       timestamptz
);
CREATE UNIQUE INDEX subscription_payments_operation_unique ON subscription_payments (method, operation_number);
CREATE UNIQUE INDEX subscription_payments_one_pending ON subscription_payments (organizer_id) WHERE status = 'PENDING';
CREATE INDEX subscription_payments_created_idx ON subscription_payments (created_at DESC);

-- Igual que las demás: sin acceso desde la API de datos automática de Amplify.
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_payments ENABLE ROW LEVEL SECURITY;
