# Al Toque

**Al Toque** es una plataforma web para organizar pichangas y torneos de fútbol amateur en Lima, Perú. Los organizadores publican eventos, controlan cupos, validan pagos por Yape o Plin, arman equipos y registran resultados. Los jugadores encuentran eventos, se inscriben, envían su comprobante y siguen los resultados.

Esta es una primera versión funcional: corre completa en tu computadora con Docker y PostgreSQL. No usa servicios en la nube.

---

## Contenido

1. [Tecnologías](#tecnologías)
2. [Arquitectura](#arquitectura)
3. [Requisitos](#requisitos)
4. [Instalación y ejecución](#instalación-y-ejecución)
5. [Configuración](#configuración)
6. [Acceso a la web](#acceso-a-la-web)
7. [Usuarios de demostración](#usuarios-de-demostración-solo-entorno-local)
8. [Datos de prueba](#datos-de-prueba)
9. [Comandos Docker](#comandos-docker)
10. [Migraciones](#migraciones)
11. [Seed](#seed)
12. [Reiniciar la base de datos desde cero](#reiniciar-la-base-de-datos-desde-cero)
13. [Desarrollo sin Docker para la app](#desarrollo-sin-docker-para-la-app)
14. [Pruebas y calidad](#pruebas-y-calidad)
15. [Retención de datos](#retención-de-datos)
16. [Solución de errores frecuentes](#solución-de-errores-frecuentes)

---

## Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Lucide, React Hook Form, Zod |
| Backend | Route Handlers de Next.js en el **mismo** proyecto, módulos de dominio en `backend/src` |
| Base de datos | PostgreSQL 17, Prisma 7 (driver adapter `pg`), migraciones versionadas |
| Seguridad | Argon2id para contraseñas, sesiones en BD con cookie HttpOnly, validación Zod en servidor |
| Infraestructura | Docker, Docker Compose, un solo script `./start.sh` |
| Pruebas | Vitest (unitarias + integración contra PostgreSQL real), ESLint, `tsc` |

## Arquitectura

Monolito modular: **una sola aplicación** Next.js contiene la interfaz, la API y la lógica de negocio. No hay microservicios.

```text
Navegador ──HTTP──► Next.js (contenedor "app")
                     ├─ frontend/app        páginas (Server Components) y /api (Route Handlers)
                     ├─ backend/src         módulos de dominio, autorización, Prisma
                     └─ shared/             validaciones Zod y formatos usados en ambos lados
                              │
                              ▼
                     PostgreSQL 17 (contenedor "db", volumen persistente)
```

Detalle en [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), el modelo de datos en [docs/DATABASE.md](docs/DATABASE.md) y los recorridos de usuario en [docs/USER_FLOWS.md](docs/USER_FLOWS.md).

```text
.
├── start.sh / stop.sh        levantar y detener todo
├── .env.example              variables de entorno (copiar a .env)
├── docker/                   Dockerfile, docker-compose.yaml, entrypoint, init de PostgreSQL
├── scripts/                  wait-for-db.sh, healthcheck.sh, utilidades de desarrollo
├── frontend/                 proyecto Next.js (páginas, componentes, API)
├── backend/                  dominio, Prisma (schema, migraciones, seed), pruebas
├── shared/                   código isomórfico (validadores, etiquetas, formato)
└── docs/                     arquitectura, base de datos y flujos
```

## Requisitos

- **Docker Desktop** (macOS/Windows) o Docker Engine (Linux) con **Docker Compose v2** (`docker compose`).
- Puertos libres: `3000` (web) y `5433` en `127.0.0.1` (PostgreSQL para herramientas). Se pueden cambiar.
- Solo para desarrollo y pruebas fuera de Docker: **Node.js 22 o superior** y npm 11.

No necesitas instalar PostgreSQL.

## Instalación y ejecución

```bash
git clone <url-del-repositorio> al-toque
cd al-toque
chmod +x start.sh stop.sh
./start.sh
```

`./start.sh`:

1. Verifica que Docker y Docker Compose estén instalados y funcionando.
2. Crea `.env` desde `.env.example` si no existe (con un `AUTH_SECRET` aleatorio) y te avisa.
3. Construye la imagen y levanta `db` y `app` con `docker compose ... up --build -d --wait`.
4. Espera a que ambos contenedores estén **healthy**. Si algo falla, muestra el estado y los últimos logs y termina con error.
5. Imprime las direcciones de acceso.

Al arrancar, el contenedor `app` espera a PostgreSQL, aplica las migraciones pendientes, carga los datos de demostración (si `SEED_DEMO_DATA=true`) e inicia Next.js.

Los argumentos extra se pasan a `docker compose up`, por ejemplo `./start.sh --force-recreate`.

Para detener todo **sin borrar datos**:

```bash
./stop.sh
```

## Configuración

Copia el archivo de ejemplo (start.sh lo hace por ti si no existe):

```bash
cp .env.example .env
```

| Variable | Uso |
|---|---|
| `APP_PORT` | Puerto de la web en tu máquina (por defecto 3000). Si lo cambias, cambia también `APP_URL`. |
| `APP_URL` | URL base para enlaces de WhatsApp y de recuperación de contraseña. |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Credenciales de la base de datos local. |
| `DB_HOST_PORT` | Puerto de PostgreSQL publicado solo en `127.0.0.1` (por defecto 5433). |
| `DATABASE_URL` | Conexión desde el contenedor (host `db`). Docker Compose la fija a partir de las variables anteriores. |
| `DATABASE_URL_HOST`, `TEST_DATABASE_URL` | Conexiones desde tu máquina (Prisma Studio, desarrollo y pruebas). |
| `AUTH_SECRET` | Secreto de al menos 32 caracteres para el HMAC de tokens de sesión. |
| `SESSION_TTL_DAYS`, `COOKIE_SECURE` | Duración de la sesión; `COOKIE_SECURE=true` solo con HTTPS. |
| `UPLOAD_DIR`, `MAX_UPLOAD_MB` | Carpeta de archivos (volumen Docker) y tamaño máximo por archivo. |
| `MAIL_DRIVER`, `MAIL_FROM`, `ENABLE_DEV_MAILBOX` | Correo local: los mensajes se guardan en la BD y se ven en `/dev/mailbox`. |
| `SEED_DEMO_DATA` | `true` carga datos de demostración al arrancar. **Nunca en producción.** |
| `EXPORT_RETENTION_DAYS`, `RECEIPT_RETENTION_DAYS` | Retención de reportes (7 días) y de imágenes de comprobantes. |
| `MAINTENANCE_INTERVAL_SECONDS` | Cada cuánto se liberan reservas vencidas y se ofrecen cupos de la lista de espera. |

Si los puertos están ocupados, cambia `APP_PORT` (y `APP_URL`) o `DB_HOST_PORT` en `.env` y vuelve a ejecutar `./start.sh`.

## Acceso a la web

| Servicio | Dirección |
|---|---|
| Web | <http://localhost:3000> |
| Salud de la app | <http://localhost:3000/api/health> |
| Bandeja de correo local | <http://localhost:3000/dev/mailbox> (si `ENABLE_DEV_MAILBOX=true`) |
| PostgreSQL (herramientas) | `localhost:5433`, base `al_toque` (solo desde tu máquina) |

**Prisma Studio** (explorador visual de la base de datos), con los contenedores levantados y las dependencias instaladas (`npm install`):

```bash
npm run db:studio
```

Usa `DATABASE_URL_HOST` (puerto 5433) y abre <http://localhost:5555>.

## Usuarios de demostración (solo entorno local)

> Estas credenciales existen únicamente en los datos de demostración locales. **Nunca las uses en producción** ni actives `SEED_DEMO_DATA` fuera de tu computadora.

Contraseña para todas: `AlToque123`

| Rol | Correo | Qué ver |
|---|---|---|
| Organizador | `organizador@altoque.local` | Carlos Ramírez Soto, organización "Pichangas Miraflores". Dashboard, eventos, pagos pendientes, equipos y resultados. |
| Organizador 2 | `organizador2@altoque.local` | María Fernanda Torres, "Liga Surco F7". Sirve para comprobar el aislamiento entre organizadores. |
| Jugador | `jugador@altoque.local` | Diego Quispe Huamán. Tiene una reserva por pagar, un pago en revisión y un lugar en una lista de espera. |
| Administrador | `admin@altoque.local` | Resumen general de la plataforma en `/admin`. |

Además hay 15 jugadores con nombres y distritos de Lima (por ejemplo `luis.mendoza@altoque.local`, `jorge.paredes@altoque.local`), con la misma contraseña.

## Datos de prueba

El seed crea eventos coherentes con Lima:

- **Pichanga de los jueves — Miraflores**: publicada, con cupos, pagos pendientes, aprobados y rechazados.
- **Pichanga sabatina — Surquillo**: llena, con lista de espera.
- **Pichanga del martes — Miraflores (3 ediciones)**: finalizadas en semanas anteriores, con equipos, partidos y goles (alimentan las estadísticas del dashboard).
- **Pichanga nocturna — Barranco**: borrador.
- **Copa Navidad F7 — San Borja**: torneo finalizado con 6 partidos y tabla de posiciones.
- **Torneo Relámpago F7 — Surco**: torneo publicado con fixture programado.
- **Fulbito gratuito de domingo — San Miguel**: evento gratuito.

También crea métodos de pago Yape/Plin con QR de demostración y los planes (Demostración, Evento individual S/ 10 + IGV = S/ 11.80, Pro S/ 40 + IGV = S/ 47.20). **No se realizan cobros reales.**

## Comandos Docker

```bash
# Estado de los contenedores
docker compose -f docker/docker-compose.yaml ps

# Logs de la aplicación / de la base de datos
docker compose -f docker/docker-compose.yaml logs -f app
docker compose -f docker/docker-compose.yaml logs -f db

# Reiniciar solo la app (los datos se conservan)
docker compose -f docker/docker-compose.yaml restart app

# Consola de PostgreSQL
docker compose -f docker/docker-compose.yaml exec db psql -U al_toque -d al_toque

# Proceso de retención (simulación / aplicar)
docker compose -f docker/docker-compose.yaml exec app node backend/dist/retention.mjs
docker compose -f docker/docker-compose.yaml exec app node backend/dist/retention.mjs --apply
```

## Migraciones

Las migraciones están en `backend/prisma/migrations` y **se versionan**. El contenedor las aplica automáticamente al arrancar (`prisma migrate deploy`).

Para crear una migración nueva durante el desarrollo (con `db` levantado):

```bash
npm install
# 1. Edita backend/prisma/schema.prisma
npm run db:migrate:dev -- --name descripcion_del_cambio
# 2. Revisa el SQL generado y vuelve a ejecutar ./start.sh
```

Aplicar migraciones pendientes manualmente desde tu máquina: `npm run db:migrate`.

## Seed

El seed (`backend/prisma/seed.ts`) es **idempotente**: se puede ejecutar varias veces sin duplicar datos (usa correos, slugs y códigos de plan como claves). Corre en cada arranque del contenedor si `SEED_DEMO_DATA=true`.

Ejecutarlo manualmente:

```bash
npm run db:seed                                                      # desde tu máquina
docker compose -f docker/docker-compose.yaml exec app node backend/dist/seed.mjs   # dentro del contenedor
```

## Reiniciar la base de datos desde cero

`./stop.sh` **no** borra datos. Para eliminar la base de datos y los archivos subidos (comprobantes, imágenes) y empezar de cero:

```bash
# ATENCIÓN: borra de forma irreversible todos los datos locales.
docker compose -f docker/docker-compose.yaml down -v
./start.sh
```

Los volúmenes se llaman `al-toque-postgres-data` y `al-toque-uploads-data`.

## Desarrollo sin Docker para la app

PostgreSQL sigue corriendo en Docker; la app corre en tu máquina con recarga en caliente:

```bash
npm install
docker compose --env-file .env -f docker/docker-compose.yaml up -d db --wait
npm run db:migrate
npm run db:seed
npm run dev            # http://localhost:3000 (usa DATABASE_URL_HOST y ./uploads)
```

Si el contenedor `app` está usando el puerto 3000, detenlo antes (`docker compose -f docker/docker-compose.yaml stop app`) o usa `npm run dev -- -p 3001`.

## Pruebas y calidad

Las pruebas de integración usan una base de datos **separada** (`al_toque_test`, creada automáticamente por el contenedor `db`), nunca la de desarrollo.

```bash
npm run lint         # ESLint
npm run typecheck    # TypeScript
npm test             # Vitest: unitarias + integración contra PostgreSQL (requiere db levantado)
npm run test:unit    # solo unitarias (sin base de datos)
npm run build        # build de producción
./scripts/test-persistence.sh   # verifica que los datos sobreviven a stop/start y a reinicios
```

## Retención de datos

- Reportes exportados (CSV/PDF): se conservan **7 días** y luego se eliminan.
- Imágenes de comprobantes: se purgan `RECEIPT_RETENTION_DAYS` días después de finalizado o cancelado el evento. El registro del pago **se conserva**.
- Sesiones vencidas, tokens de recuperación usados y correos locales antiguos se eliminan.
- Nunca se borran pagos, pedidos de la plataforma ni la auditoría.

El proceso corre en modo simulación por defecto (`npm run retention`) y solo borra con `--apply`. Detalle en [docs/DATABASE.md](docs/DATABASE.md#retención-de-datos).

## Solución de errores frecuentes

| Problema | Solución |
|---|---|
| `Docker no está en ejecución` | Abre Docker Desktop y espera a que diga "running". |
| `port is already allocated` | Cambia `APP_PORT`/`APP_URL` o `DB_HOST_PORT` en `.env` y ejecuta `./start.sh`. |
| La app no queda *healthy* | `docker compose -f docker/docker-compose.yaml logs -f app`. Revisa que `AUTH_SECRET` tenga 32 caracteres o más. |
| Cambié `POSTGRES_PASSWORD` y la app no conecta | La contraseña se fija al crear el volumen. Vuelve al valor anterior o reinicia la base de datos (`down -v`). |
| `npm test` falla al conectar | Levanta la base de datos: `docker compose --env-file .env -f docker/docker-compose.yaml up -d db --wait`. |
| No me llega el correo de recuperación | En local los correos se guardan en la BD: ábrelos en `/dev/mailbox`. |
| Quiero empezar de cero | Ver [Reiniciar la base de datos desde cero](#reiniciar-la-base-de-datos-desde-cero). |
| Cambios en el código no aparecen en Docker | `./start.sh` reconstruye la imagen; si persiste, `./start.sh --force-recreate`. |
