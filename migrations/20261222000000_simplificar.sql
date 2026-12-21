-- Simplificación: el jugador ya no da su documento, y el evento indica si habrá dron o fotos.

ALTER TABLE registrations
  ALTER COLUMN doc_type DROP NOT NULL,
  ALTER COLUMN doc_number DROP NOT NULL;

ALTER TABLE events
  ADD COLUMN has_drone boolean NOT NULL DEFAULT false,
  ADD COLUMN has_photos boolean NOT NULL DEFAULT false;
