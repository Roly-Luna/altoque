ALTER TABLE organizers ALTER COLUMN google_sub DROP NOT NULL,
  ADD COLUMN password_hash text,
  ADD CONSTRAINT account_method CHECK (google_sub IS NOT NULL OR password_hash IS NOT NULL);

ALTER TABLE registrations
  ADD COLUMN player_id uuid REFERENCES organizers(id),
  ADD COLUMN security_code varchar(3) CHECK (security_code ~ '^[0-9]{3}$');
CREATE INDEX registrations_player_event ON registrations(player_id, event_id, created_at DESC);
