-- DNI de la organizadora (una cuenta por persona) y contacto opcional del jugador para avisos.

ALTER TABLE organizers
  ADD COLUMN dni char(8),
  ADD COLUMN dni_name varchar(120),
  ADD COLUMN dni_lookups smallint NOT NULL DEFAULT 0,
  ADD CONSTRAINT organizers_dni_format CHECK (dni IS NULL OR dni ~ '^[0-9]{8}$');

CREATE UNIQUE INDEX organizers_dni_unique ON organizers (dni) WHERE dni IS NOT NULL;

ALTER TABLE registrations
  ADD COLUMN email varchar(254),
  ADD COLUMN phone char(9),
  ADD CONSTRAINT registrations_phone_format CHECK (phone IS NULL OR phone ~ '^9[0-9]{8}$');
