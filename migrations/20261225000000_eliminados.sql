-- Registro mínimo de lo eliminado, para el filtro «Eliminados». El versus o torneo sí se borra (con jugadores, fotos y link).
CREATE TABLE deleted_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id uuid NOT NULL REFERENCES organizers(id) ON DELETE CASCADE,
  kind varchar(10) NOT NULL CHECK (kind IN ('EVENT', 'TOURNAMENT')),
  name text NOT NULL,
  venue text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  deleted_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE deleted_items ENABLE ROW LEVEL SECURITY;
CREATE INDEX deleted_items_organizer_idx ON deleted_items (organizer_id, kind, starts_at DESC);
