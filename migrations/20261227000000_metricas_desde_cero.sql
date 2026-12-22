-- Pedido por el dueño: el conteo de visitas empieza de cero, sin las pruebas del lanzamiento.
-- Solo borra contadores de uso. Cuentas, versus, torneos, pagos y actividad de organizadores no se tocan.
TRUNCATE metric_counts, metric_visits;
