-- Pedido por el dueño: empezar de cero y que eliminar sea definitivo.
-- Borra TODOS los versus y torneos, con sus jugadores, pagos, equipos, partidos y fotos (ON DELETE CASCADE). No se puede deshacer.
-- Cuentas, planes y pagos de planes no se tocan. Como al eliminar desde el panel, se devuelve el pase de lo que aún no empezó.
UPDATE organizers o SET event_credits = o.event_credits + x.n
  FROM (SELECT organizer_id, count(*)::int AS n FROM events WHERE used_credit AND starts_at > now() GROUP BY 1) x WHERE x.organizer_id = o.id;
UPDATE organizers o SET tournament_credits = o.tournament_credits + x.n
  FROM (SELECT organizer_id, count(*)::int AS n FROM tournaments WHERE used_credit AND starts_at > now() GROUP BY 1) x WHERE x.organizer_id = o.id;
DELETE FROM events;
DELETE FROM tournaments;
DELETE FROM event_finance_archive;
-- La tabla queda vacía y sin uso: no se quita para no romper la versión anterior mientras se publica esta.
DELETE FROM deleted_items;
