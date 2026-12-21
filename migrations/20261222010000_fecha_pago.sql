-- Fecha y hora del pago según la captura (leída por IA). NULL si no se pudo leer.
ALTER TABLE registrations ADD COLUMN paid_at timestamptz;
