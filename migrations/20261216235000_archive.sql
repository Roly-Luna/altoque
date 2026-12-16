-- Sin FK al partido: sobrevive al borrado. No copiar texto libre ni datos de pagos individuales.
CREATE TABLE event_finance_archive (
  event_id uuid PRIMARY KEY,
  organizer_id uuid NOT NULL REFERENCES organizers(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status varchar(10) NOT NULL CHECK (status IN ('OPEN', 'CLOSED', 'CANCELED')),
  capacity integer NOT NULL,
  players integer NOT NULL,
  yape_cents bigint NOT NULL,
  plin_cents bigint NOT NULL,
  archived_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE event_finance_archive ENABLE ROW LEVEL SECURITY;
CREATE INDEX event_finance_archive_period_idx ON event_finance_archive (organizer_id, starts_at);
CREATE INDEX events_archive_due_idx ON events (organizer_id, ends_at, id);
