# Arquitectura de Al Toque

## Decisiones

| Decisión | Motivo |
|---|---|
| **Monolito modular** en un solo proyecto Next.js | Un MVP para un equipo pequeño: un despliegue, una base de código, transacciones simples. Los módulos de dominio están separados para poder extraerlos si algún día hiciera falta. Sin microservicios. |
| Backend en Route Handlers + `backend/src` | La API y la lógica viven en el mismo proceso que la interfaz; los Server Components llaman a los servicios directamente (sin un salto HTTP extra). |
| PostgreSQL 17 + Prisma 7 | Integridad (FK, UNIQUE, CHECK), transacciones con bloqueo de filas para los cupos, migraciones versionadas. |
| Sesiones en BD + cookie HttpOnly | Revocables (logout, cambio de contraseña), sin tokens en LocalStorage. |
| Archivos en volumen Docker | Comprobantes privados servidos solo tras verificar permisos; nada en la carpeta pública. |
| Docker Compose + `start.sh` | Un comando levanta todo en local; sin nube, sin Supabase/Firebase. |

## Vista general

```text
┌──────────────────────── Navegador ────────────────────────┐
│ Páginas React (Server + Client Components), Tailwind       │
│ LocalStorage: SOLO tema y preferencias no sensibles        │
└───────────────┬───────────────────────────────────────────┘
                │ HTTP (cookie HttpOnly altoque_session)
┌───────────────▼──────────── contenedor "app" ─────────────┐
│ Next.js 16 (node frontend/server.js, usuario no root)      │
│                                                            │
│  frontend/proxy.ts ── redirección temprana de rutas privadas│
│  frontend/app/(páginas) ──► servicios (lectura directa)     │
│  frontend/app/api/*     ──► route(): sesión, CSRF, errores  │
│                              └─► backend/src/modules/*      │
│                                     ├─ Zod (shared/)        │
│                                     ├─ autorización tenant  │
│                                     └─ Prisma (adapter pg)  │
│  instrumentation.ts ── bucle de mantenimiento (60 s)        │
│  /app/uploads (volumen) ── comprobantes, QR, imágenes       │
└───────────────┬───────────────────────────────────────────┘
                │ red interna al-toque-internal
┌───────────────▼──────────── contenedor "db" ──────────────┐
│ PostgreSQL 17 (volumen al-toque-postgres-data)             │
│ BD al_toque + BD al_toque_test (pruebas)                   │
└────────────────────────────────────────────────────────────┘
```

## Capas

1. **Presentación** (`frontend/app`, `frontend/components`): páginas, formularios con React Hook Form + Zod, estados de carga/vacío/error, tema claro/oscuro.
2. **API** (`frontend/app/api`): cada handler declara su nivel de acceso con `route("public" | "optional" | "user" | "organizer" | "admin", ...)`. `route()` resuelve la sesión, exige el contexto de organizador cuando corresponde, valida CSRF en métodos que modifican datos y traduce errores a JSON consistente.
3. **Dominio** (`backend/src/modules`): reglas de negocio, transacciones, auditoría. Es la única capa que decide.
4. **Datos** (`backend/prisma`, `backend/src/services/prisma.ts`): esquema, migraciones, cliente Prisma.
5. **Compartido** (`shared/`): validadores Zod, etiquetas en español y formato (moneda PEN, hora de Lima). Se usa en navegador y servidor; no importa nada del backend.

Regla: los componentes de cliente nunca importan `@backend/*` (lo verifica ESLint).

## Multitenencia

Cada organizador es un tenant. Las tablas de negocio llevan `organizer_id`. El servidor obtiene el tenant de la membresía del usuario en sesión (`requireOrganizerContext`) y todas las consultas filtran por él. Los IDs recibidos del navegador solo identifican el recurso; si no pertenece al tenant, la respuesta es `404`. Las inscripciones y pagos heredan el `organizer_id` del evento, no del cliente.

## Concurrencia de cupos

Inscribirse, enviar comprobante, revisar pagos, cancelar y el mantenimiento se ejecutan en una transacción que primero bloquea la fila del evento (`SELECT ... FOR UPDATE`). Dentro de ella:

1. Se vencen reservas y ofertas de lista de espera expiradas (`sweepEvent`).
2. Se cuenta la ocupación: `CONFIRMED` + `PENDING_VALIDATION` + `RESERVED` vigentes + ofertas `OFFERED` vigentes.
3. Si hay cupo, se reserva; si no, `EVENT_FULL`.

Además, `UNIQUE(event_id, user_id)` impide que un jugador tenga dos inscripciones en el mismo evento. Las pruebas verifican 12 solicitudes simultáneas por 3 cupos → exactamente 3 inscripciones.

## Pagos

- **Inscripciones** (jugador → organizador): Yape/Plin fuera de la app. El jugador sube la captura y opcionalmente el número de operación; el organizador revisa su app y **aprueba o rechaza manualmente**. No hay verificación bancaria automática.
- **Plataforma** (organizador → Al Toque): planes con IGV, pedidos `PENDING` sin cobro real. El MVP funciona con un plan de demostración.

Son flujos y tablas separados (`participant_payments` vs `platform_orders`).

## Tareas en segundo plano

`instrumentation.ts` inicia en el servidor un bucle (`MAINTENANCE_INTERVAL_SECONDS`) que libera reservas vencidas, vence ofertas de la lista de espera y ofrece los cupos liberados al siguiente en la fila. La retención de datos es un proceso aparte, manual (`retention.mjs`, simulación por defecto).

## Docker

- `docker/Dockerfile`: multi-stage (deps → build → migrator → runtime). Runtime con la salida standalone de Next.js, CLI de Prisma para migraciones, scripts empaquetados, usuario `node`, `tini` como PID 1, `HEALTHCHECK` contra `/api/health`.
- `docker/entrypoint.sh`: espera a la BD → `prisma migrate deploy` → seed si `SEED_DEMO_DATA=true` → `node frontend/server.js`.
- `docker/docker-compose.yaml`: `db` (healthcheck `pg_isready`, volumen, puerto solo en 127.0.0.1) y `app` (espera `db` healthy, healthcheck, `restart: unless-stopped`), red interna `al-toque-internal`.

## Seguridad (resumen)

Argon2id; cookies HttpOnly; CSRF por cabecera personalizada + Origin/Sec-Fetch-Site; Zod en todas las entradas; consultas parametrizadas (Prisma y `$queryRaw` con plantillas); validación de archivos por firma y tamaño; logs JSON con redacción de campos sensibles; cabeceras de seguridad; rate limit en login/registro/recuperación; auditoría de acciones relevantes.
