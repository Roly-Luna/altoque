# Base de datos de Al Toque

PostgreSQL 17, administrada con Prisma 7. Esquema: [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma). Migraciones versionadas: [`backend/prisma/migrations`](../backend/prisma/migrations).

## Convenciones

- Claves primarias UUID (`gen_random_uuid()`).
- Tablas y columnas en `snake_case` (`@@map` / `@map`); modelos en PascalCase.
- Dinero en **céntimos** (`INTEGER`), moneda `PEN` (verificada con CHECK).
- Fechas `timestamptz(3)`. La interfaz muestra la hora de Lima (UTC-5).
- Toda tabla de negocio lleva `organizer_id` (tenant) con índice.
- Borrado: los registros financieros y la auditoría nunca se borran; se cambian de estado.

## Diagrama (simplificado)

```text
User 1─1 Profile
User 1─* Session, PasswordResetToken
User 1─* OrganizerMember *─1 Organizer
Organizer 1─* Subscription *─1 Plan
Organizer 1─* PlatformOrder *─1 Plan
Organizer 1─* PaymentMethod
Organizer 1─* Event
Event 1─* EventParticipant *─1 User
Event 1─* WaitlistEntry *─1 User
Event 1─* Team 1─* TeamPlayer 1─1 EventParticipant
Event 1─* Match (home Team, away Team) 1─* Goal (Team, scorer EventParticipant?)
EventParticipant 1─* ParticipantPayment 1─* PaymentReceipt
Event 1─* EventExport
AuditLog, MailMessage (independientes)
```

## Tablas

| Tabla | Propósito | Claves e índices relevantes |
|---|---|---|
| `users` | Cuenta: correo (minúsculas, único), hash Argon2id, roles `PLAYER`/`ORGANIZER`/`ADMIN` | `email` UNIQUE, CHECK minúsculas |
| `profiles` | Teléfono, distrito, posición, pie, nivel, foto | `user_id` UNIQUE |
| `sessions` | Sesiones activas; solo el HMAC del token | `token_hash` UNIQUE, índice `expires_at` |
| `password_reset_tokens` | Recuperación (un uso, 30 min) | `token_hash` UNIQUE |
| `mail_messages` | Bandeja de correo local (`/dev/mailbox`) | índice `created_at` |
| `organizers` | Tenants (organizaciones) | `slug` UNIQUE |
| `organizer_members` | Usuario ↔ organizador con rol `OWNER`/`ADMIN`/`STAFF` | UNIQUE (`organizer_id`, `user_id`) |
| `plans` | Demostración, Evento individual (S/ 10 → 11.80), Pro (S/ 40 → 47.20) | `code` UNIQUE, CHECK precios |
| `subscriptions` | Plan vigente del organizador (`DEMO`, `ACTIVE`, …) | (`organizer_id`, `status`) |
| `platform_orders` | Pedidos a la plataforma, sin cobro real | CHECK `total = subtotal + igv` |
| `events` | Pichangas y torneos: fecha, sede, precio, cupo, equipos, reserva | `slug` UNIQUE; (`organizer_id`, `status`, `starts_at`); CHECK precio ≥ 0, cupo 2–500, fin > inicio |
| `event_participants` | Inscripción: `RESERVED` → `PENDING_VALIDATION` → `CONFIRMED` / `CANCELED` / `EXPIRED` | UNIQUE (`event_id`, `user_id`); (`status`, `expires_at`); CHECK reserva con vencimiento |
| `waitlist_entries` | Lista de espera FIFO: `WAITING` → `OFFERED` → `CLAIMED` / `EXPIRED` / `CANCELED` | UNIQUE (`event_id`, `user_id`) |
| `teams` | Equipos del evento (nombre, color hex, capacidad) | UNIQUE (`event_id`, `name`); CHECK color |
| `team_players` | Jugador asignado a un equipo | `participant_id` UNIQUE |
| `matches` | Partidos con marcador derivado de los goles | CHECK equipos distintos, marcador ≥ 0 |
| `goals` | Goles (goleador opcional, minuto, autogol) | CHECK minuto 0–200 |
| `payment_methods` | Yape/Plin del organizador (titular, celular, QR) | CHECK celular de 9 dígitos |
| `participant_payments` | Pago de inscripción: `PENDING` → `APPROVED` / `REJECTED` / `REFUNDED`, revisor, motivo | (`organizer_id`, `status`, `submitted_at`) |
| `payment_receipts` | Archivo del comprobante (clave privada, MIME, tamaño, SHA-256, `purged_at`) | (`organizer_id`, `created_at`) |
| `event_exports` | Reportes CSV/PDF con `expires_at` (7 días) | índice `expires_at` |
| `audit_logs` | Quién hizo qué y cuándo | (`organizer_id`, `created_at`) |

## Integridad

Además de claves foráneas y `UNIQUE`, la migración inicial agrega restricciones `CHECK` (precios, cupos, rangos de equipos, fin posterior al inicio, moneda PEN, colores hex, equipos distintos en un partido, minuto del gol, celular de 9 dígitos, tamaño de archivo > 0, totales de pedidos, vencimiento de exportaciones). La validación Zod en el servidor es la primera barrera; PostgreSQL es la última.

Los cupos se protegen con un bloqueo de fila sobre el evento dentro de cada transacción que cambia la ocupación (ver [ARCHITECTURE.md](ARCHITECTURE.md#concurrencia-de-cupos)).

## Migraciones

| Acción | Comando |
|---|---|
| Crear (desarrollo) | `npm run db:migrate:dev -- --name descripcion` |
| Aplicar desde tu máquina | `npm run db:migrate` |
| Aplicar en Docker | automático al iniciar el contenedor `app` (`prisma migrate deploy`) |
| Explorar datos | `npm run db:studio` |

Nunca se modifica una migración ya aplicada: se crea una nueva.

## Seed de demostración

[`backend/prisma/seed.ts`](../backend/prisma/seed.ts) es idempotente: usa claves estables (correos, slugs de eventos, códigos de plan) y no sobrescribe lo modificado desde la app. Crea 1 administrador, 2 organizadores, 16 jugadores, 9 eventos en Lima (publicados, llenos, borrador, finalizados, torneos, gratuito), inscripciones y pagos en todos los estados, equipos, partidos y goles. Solo para el entorno local.

## Retención de datos

Proceso: [`backend/src/modules/reports/retention.service.ts`](../backend/src/modules/reports/retention.service.ts). Por defecto es una **simulación** que solo informa; borra únicamente con `--apply`.

| Dato | Regla |
|---|---|
| Reportes exportados (`event_exports` + archivo) | Se eliminan al vencer (`EXPORT_RETENTION_DAYS`, 7 días). Mientras tanto no se pueden descargar si ya vencieron. |
| Imágenes de comprobantes | Se borra el **archivo** `RECEIPT_RETENTION_DAYS` días (90 por defecto) después de que el evento finalizó o se canceló. La fila queda con `purged_at`. |
| Pagos (`participant_payments`), pedidos (`platform_orders`), auditoría | **Nunca** se eliminan (respaldo contable y legal). |
| Sesiones vencidas, tokens de recuperación usados o vencidos | Se eliminan. |
| Correos de la bandeja local con más de 30 días | Se eliminan. |

```bash
npm run retention                     # simulación (desde tu máquina)
npm run retention -- --apply          # aplicar
docker compose -f docker/docker-compose.yaml exec app node backend/dist/retention.mjs [--apply]
```

Cada ejecución con `--apply` queda registrada en `audit_logs` (`retention.applied`).

## Respaldo y reinicio

```bash
# Respaldo
docker compose -f docker/docker-compose.yaml exec db pg_dump -U al_toque al_toque > respaldo.sql

# Reinicio total (borra datos y archivos de forma irreversible)
docker compose -f docker/docker-compose.yaml down -v && ./start.sh
```

La base `al_toque_test` (pruebas) la crea `docker/init/01-create-test-database.sh` al inicializar el volumen.
