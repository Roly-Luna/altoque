# Flujos de usuario de Al Toque

Cada flujo indica las pantallas, la regla de negocio y dónde está probado. Las credenciales de demostración están en el [README](../README.md#usuarios-de-demostración-solo-entorno-local) (solo entorno local).

## 1. Registro e inicio de sesión

1. `/register`: nombre completo, correo y contraseña (mínimo 8 caracteres, con mayúscula, minúscula y número). Se crea la cuenta con rol `PLAYER` y la sesión queda iniciada.
2. `/login`: correo y contraseña. Un error no revela si el correo existe.
3. `/forgot-password` → enlace de un solo uso (30 min). En local el correo se ve en `/dev/mailbox`. `/reset-password` cambia la contraseña y cierra las demás sesiones.
4. Cerrar sesión desde el menú de usuario revoca la sesión en la BD.

Pruebas: `backend/tests/integration/auth.test.ts`.

## 2. Convertirse en organizador

1. Un jugador entra a `/dashboard` → `/dashboard/onboarding`.
2. Escribe el nombre de su organización. Se crea el tenant, su membresía `OWNER`, el rol `ORGANIZER` y una suscripción de demostración. La misma cuenta sigue siendo jugador.
3. En `/dashboard/payment-methods` registra Yape y/o Plin (titular, celular de 9 dígitos, QR opcional).

Pruebas: `auth.test.ts` → "creación de organizador".

## 3. Crear, publicar y duplicar un evento

1. `/dashboard/events/new`: nombre, formato (pichanga o torneo), modalidad (F5–F11), fecha y horas (Lima), sede, dirección, distrito, precio (0 = gratis), cupo, equipos, tiempo de reserva.
2. El evento nace como **borrador** (no visible al público). Desde su página: **Publicar**, **Iniciar**, **Finalizar**, **Cancelar** o volver a borrador si no tiene inscritos.
3. **Duplicar** crea una copia en borrador (por defecto una semana después), útil para pichangas semanales; puede copiar los equipos.
4. **Compartir** por WhatsApp o copiando el enlace público.

Pruebas: `events-registration.test.ts` → "crear y publicar eventos".

## 4. Encontrar e inscribirse en un evento

1. `/events`: búsqueda por texto, distrito, fecha (hoy, esta semana, fin de semana) y precio máximo. El último filtro se recuerda en LocalStorage.
2. `/events/[slug]`: fecha, sede, precio, cupos disponibles, organizador, equipos, partidos y tabla.
3. **Inscribirme** (requiere sesión):
   - Evento gratuito → inscripción **confirmada**.
   - Evento con precio → **reserva temporal** (`reservationMinutes`, por defecto 60 min) para pagar.
4. Evento lleno → **Unirme a la lista de espera**.

Reglas: no se supera el cupo, ni con solicitudes simultáneas; un jugador no puede inscribirse dos veces; no se aceptan inscripciones en eventos cancelados, finalizados o ya iniciados.

Pruebas: `events-registration.test.ts` → "inscripciones y cupos" (incluye 12 solicitudes simultáneas por 3 cupos).

## 5. Pagar con Yape o Plin

1. En `/profile/registrations/[id]` el jugador ve el monto, el titular, el celular y el QR del organizador (solo los ve quien tiene una inscripción en ese organizador).
2. Paga en su app de Yape/Plin (fuera de Al Toque).
3. Sube la captura (JPG, PNG, WEBP o PDF, máximo 5 MB) y opcionalmente el número de operación. La inscripción pasa a **pago en revisión** y deja de vencer.
4. Si la reserva vence antes de enviar el comprobante, el cupo se libera y se ofrece a la lista de espera.

Al Toque **no verifica pagos automáticamente** y no cobra nada.

Pruebas: `payments.test.ts` → "envío de comprobantes".

## 6. Validar pagos (organizador)

1. `/dashboard/payments` (todos los eventos) o la pestaña **Pagos** de un evento: filtros por estado; se ve la captura (privada), el número de operación y el monto.
2. El organizador revisa su app de Yape/Plin y decide:
   - **Aprobar** → inscripción **confirmada**.
   - **Rechazar** (motivo obligatorio) → el jugador vuelve a tener una reserva para enviar otro comprobante; ve el motivo.
   - **Reembolsar** (tras devolver el dinero por fuera) → inscripción cancelada, cupo liberado, el pago queda como registro.

Pruebas: `payments.test.ts` → "validación manual de pagos".

## 7. Lista de espera

1. Con el evento lleno, el jugador se une a la lista (orden de llegada).
2. Cuando se libera un cupo (cancelación, reserva vencida, reembolso), el primero recibe una **oferta** con tiempo límite; ese cupo queda apartado para él.
3. Si se inscribe, la entrada queda `CLAIMED`; si la oferta vence, pasa al siguiente.

El mantenimiento periódico (cada 60 s) y cada inscripción procesan los vencimientos.

Pruebas: `events-registration.test.ts` → "la reserva vencida libera el cupo y se ofrece a la lista de espera".

## 8. Equipos

1. Pestaña **Equipos** del evento: **Generar equipos** crea los configurados (colores distintos) o se crean a mano.
2. Se asigna cada inscrito a un equipo (respetando la capacidad) o se deja sin equipo.
3. Los equipos y sus integrantes (nombre abreviado) se ven en la página pública.

Pruebas: `teams-matches.test.ts` → "equipos".

## 9. Partidos y resultados

1. Pestaña **Partidos**: crear partidos (local, visitante, fecha, hora, fecha/ronda, cancha) o **Generar fixture** todos contra todos.
2. Registrar goles (equipo, goleador opcional, minuto, autogol). El marcador se recalcula a partir de los goles; borrar un gol lo corrige.
3. **Finalizar** el partido. Los torneos muestran la tabla de posiciones (3/1/0; diferencia de gol; goles a favor) y los goleadores.
4. `/matches` y la página del evento muestran próximos partidos y resultados.

Pruebas: `teams-matches.test.ts` → "partidos y resultados"; `backend/tests/unit/domain.test.ts` → "tabla de posiciones".

## 10. Reportes

1. Pestaña **Reportes**: resumen de inscritos, pagos y recaudación.
2. **Exportar CSV** (compatible con Excel) o **PDF**. Los archivos se conservan 7 días.

Pruebas: `reports.test.ts`.

## 11. Planes de la plataforma

1. `/pricing` muestra los planes con IGV.
2. `/dashboard/billing`: plan actual (demostración) y **Solicitar plan**, que crea un pedido pendiente. No hay cobros reales ni confirmaciones de pago inventadas.

## 12. Aislamiento entre organizadores

Un organizador solo ve y modifica sus eventos, inscritos, pagos, equipos, partidos, reportes y métodos de pago. Con el ID de un recurso ajeno obtiene "no existe o no tienes acceso". Las páginas públicas no muestran correos, teléfonos, comprobantes ni nombres completos.

Prueba manual: inicia sesión como `organizador2@altoque.local` e intenta abrir la URL de un evento de `organizador@altoque.local` en `/dashboard/events/<id>`.

Pruebas: `multitenant.test.ts`.

## 13. Tema claro/oscuro

El selector de la cabecera alterna claro / oscuro / sistema. La preferencia se guarda solo en LocalStorage y se aplica antes del primer pintado.

Pruebas: `frontend/tests/theme.test.ts`.

## 14. Persistencia

Los datos viven en PostgreSQL (volumen `al-toque-postgres-data`) y los archivos en `al-toque-uploads-data`. Sobreviven a `docker restart`, a `./stop.sh` + `./start.sh` y a reconstrucciones de la imagen.

Prueba: `./scripts/test-persistence.sh`.
