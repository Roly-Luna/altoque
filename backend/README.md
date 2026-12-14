# Al Toque — backend

Lógica de negocio, acceso a datos y API de Al Toque. **No es un servicio aparte**: se ejecuta dentro del mismo proceso Next.js que la interfaz (Route Handlers en `frontend/app/api`), siguiendo una arquitectura de monolito modular.

## Arquitectura modular

```text
backend/
├── prisma/
│   ├── schema.prisma        modelo de datos
│   ├── migrations/          migraciones SQL versionadas (incluyen CHECK constraints)
│   └── seed.ts              datos de demostración idempotentes
├── prisma.config.ts         configuración de Prisma 7 (schema, migraciones, DATABASE_URL)
├── scripts/retention.ts     proceso de retención (simulación por defecto)
├── src/
│   ├── config/env.ts        variables de entorno validadas con Zod
│   ├── middleware/api.ts    route(): autenticación, CSRF, errores y respuestas JSON
│   ├── services/            prisma, storage (archivos), audit, maintenance
│   ├── utils/               errores, crypto, logger sin datos sensibles, slug, CSV, PDF, rate limit
│   ├── validators/          parseo con Zod → errores 422 por campo
│   └── modules/
│       ├── auth/            registro, login, sesiones, recuperación de contraseña
│       ├── users/           perfil y foto
│       ├── organizers/      organizaciones (tenants), membresías, dashboard
│       ├── events/          eventos del organizador y catálogo público
│       ├── participants/    inscripciones, cupos, lista de espera, mantenimiento
│       ├── payments/        métodos Yape/Plin y validación manual de pagos
│       ├── teams/           equipos y asignación de jugadores
│       ├── matches/         partidos, goles, tabla de posiciones, goleadores
│       ├── reports/         reportes CSV/PDF y retención
│       ├── subscriptions/   planes y pedidos de la plataforma
│       ├── mail/            correo (driver local en BD / consola)
│       └── admin/           resumen de plataforma
└── tests/                   Vitest: unitarias e integración contra PostgreSQL
```

Cada Route Handler es una capa delgada: `route(nivel, handler)` resuelve la sesión, valida CSRF y delega en un servicio del módulo. Toda regla de negocio está en los servicios (no se duplica en la interfaz).

## PostgreSQL y Prisma

- PostgreSQL 17 en Docker (`postgres:17-alpine`), volumen `al-toque-postgres-data`.
- Prisma 7 con el generador `prisma-client` (salida en `src/generated/prisma`, no versionada) y el driver adapter `@prisma/adapter-pg`.
- Claves UUID (`gen_random_uuid()`), tablas en snake_case, dinero en **céntimos** (enteros), fechas `timestamptz` y zona horaria de Lima en la presentación.
- Índices por `organizer_id` y por las consultas frecuentes; restricciones `UNIQUE` (p. ej. un jugador una vez por evento) y `CHECK` (precios ≥ 0, cupos 2–500, celular de 9 dígitos, totales de pedidos = subtotal + IGV, etc.).

Detalle del modelo: [docs/DATABASE.md](../docs/DATABASE.md).

## Entidades principales

`User`, `Profile`, `Session`, `PasswordResetToken`, `Organizer`, `OrganizerMember`, `Event`, `EventParticipant`, `WaitlistEntry`, `Team`, `TeamPlayer`, `Match`, `Goal`, `PaymentMethod`, `ParticipantPayment`, `PaymentReceipt`, `EventExport`, `Plan`, `Subscription`, `PlatformOrder`, `AuditLog`, `MailMessage`.

## Migraciones

```bash
npm run db:migrate:dev -- --name cambio   # crea una migración (desarrollo)
npm run db:migrate                        # aplica pendientes desde tu máquina
```

En Docker, `docker/entrypoint.sh` ejecuta `prisma migrate deploy` en cada arranque, antes de iniciar Next.js. Las migraciones se versionan; nunca se edita una ya aplicada.

## Autenticación

- Contraseñas con **Argon2id** (`@node-rs/argon2`). Login con hash ficticio cuando el correo no existe (tiempo constante, sin enumeración).
- Sesiones del lado del servidor: la cookie `altoque_session` (HttpOnly, SameSite=Lax, Secure con `COOKIE_SECURE=true`) contiene un token aleatorio; la BD guarda solo su HMAC-SHA256 con `AUTH_SECRET`. Renovación deslizante.
- Nada de autenticación se guarda en LocalStorage.
- Recuperación de contraseña: token de un solo uso (30 min) enviado por el mailer; al restablecer se cierran todas las sesiones.
- Límite de intentos en login y registro.

## Autorización

- Niveles en `route()`: `public`, `optional`, `user`, `organizer`, `admin`.
- **Multitenant**: el `organizer_id` se obtiene SIEMPRE de la membresía del usuario en sesión (`requireOrganizerContext`), nunca del navegador. Todas las consultas del organizador filtran por ese `organizer_id`; un recurso ajeno responde `404 NOT_FOUND` (no revela que existe).
- Comprobantes: solo los ve quien los subió o un miembro del organizador del evento.
- Endpoints públicos con DTO explícitos: sin correos, teléfonos, comprobantes ni nombres completos ("Carlos M.").
- CSRF: las mutaciones exigen la cabecera `x-altoque-request: 1` y se rechazan peticiones cross-site (`Sec-Fetch-Site`/`Origin`).

## API

Todas las respuestas son JSON: éxito `{ "data": ... }`, error `{ "error": { "code", "message", "fields?" } }`.

| Código | HTTP |
|---|---|
| `VALIDATION_ERROR` | 422 |
| `UNAUTHENTICATED`, `INVALID_CREDENTIALS` | 401 |
| `FORBIDDEN`, `CSRF` | 403 |
| `NOT_FOUND` | 404 |
| `CONFLICT`, `EVENT_FULL`, `ALREADY_REGISTERED`, `INVALID_STATE` | 409 |
| `PAYLOAD_TOO_LARGE` / `UNSUPPORTED_MEDIA` | 413 / 415 |
| `RATE_LIMITED` | 429 |

Rutas principales (`frontend/app/api`):

| Grupo | Rutas |
|---|---|
| Salud | `GET /api/health` (incluye la BD) |
| Auth | `POST /api/auth/{register,login,logout,forgot-password,reset-password}`, `GET /api/auth/me` |
| Perfil | `GET/PATCH /api/profile`, `GET/POST/DELETE /api/profile/avatar` |
| Público | `GET /api/public/events[?q,district,when,maxPrice]`, `GET /api/public/events/[slug]`, `GET /api/public/matches` |
| Jugador | `POST /api/events/[slug]/register`, `POST/DELETE /api/events/[slug]/waitlist`, `GET /api/registrations[/id]`, `POST /api/registrations/[id]/cancel`, `POST /api/registrations/[id]/payment` (multipart) |
| Organizador | `/api/organizer` (crear organización), `/api/organizer/dashboard`, `/api/organizer/events[/id]` + `status`, `duplicate`, `image`, `participants`, `teams[/generate]`, `matches[/generate]`, `exports`; `/api/organizer/{participants,teams,matches,goals,payments,payment-methods,orders,exports}/...` |
| Archivos | `GET /api/receipts/[id]` (privado), `GET /api/media/events/[id]`, `GET /api/media/qr/[id]` |
| Admin | `GET /api/admin/overview` |

## Validaciones

- Esquemas Zod compartidos en `shared/validators.ts`: el formulario los usa en el navegador y el servidor **siempre** vuelve a validar (`parseInput`).
- Archivos: tamaño máximo `MAX_UPLOAD_MB`, tipo verificado por **firma binaria** (JPG, PNG, WEBP y PDF para comprobantes), nombre generado en el servidor (UUID), guardado fuera de la carpeta pública.
- Cupos: transacción con `SELECT ... FOR UPDATE` sobre el evento; ocupan cupo las inscripciones confirmadas, en validación, las reservas vigentes y las ofertas vigentes de la lista de espera. Esto impide la doble reserva con solicitudes simultáneas.
- Pagos: validación **manual** (PENDING → APPROVED / REJECTED / REFUNDED). No existe verificación bancaria automática ni cobros reales.

## Seed

`prisma/seed.ts` es idempotente (claves estables: correos, slugs, códigos de plan). Se niega a correr con `NODE_ENV=production` salvo `SEED_DEMO_DATA=true`.

```bash
npm run db:seed                       # desde tu máquina
node backend/dist/seed.mjs            # dentro del contenedor (empaquetado con esbuild)
```

## Pruebas

```bash
npm test             # unitarias + integración (BD al_toque_test)
npm run test:unit    # solo unitarias
```

- `tests/unit`: dinero/IGV, zona horaria, tabla de posiciones, nombres públicos, CSV seguro, PDF.
- `tests/integration`: registro/login, organizador, crear/publicar evento, inscripción, cupos, concurrencia (12 solicitudes simultáneas por 3 cupos), lista de espera, comprobantes, aprobar/rechazar/reembolsar, equipos, partidos, goles y tabla, multitenencia, datos públicos, reportes y retención.
- La BD de pruebas se limpia antes de cada archivo; el `globalSetup` se niega a correr si el nombre de la BD no termina en `_test`.
- Persistencia tras reinicios de Docker: `./scripts/test-persistence.sh`.
- Tema/LocalStorage: `frontend/tests/theme.test.ts`.
