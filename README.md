# Al Toque ⚽

Cobra tus pichangas por Yape o Plin, sin perseguir a nadie.

- **Organizadores** entran con Google (una cuenta por correo), crean o **reutilizan** eventos y torneos, validan los pagos y ven sus finanzas.
- **Jugadores** no crean cuenta: encuentran el evento en `/eventos` o por su link, ponen sus datos, eligen cuántos juegan (los invitados sin nombre quedan como «Invitado 1, 2…»), pagan con Yape o Plin y suben la captura.
- **Sin reservas**: el cupo solo se ocupa al enviar el pago. Si se rechaza, se libera.
- **Prueba gratis de 1 mes** (`TRIAL_DAYS`). Aún no se cobra (`ENFORCE_TRIAL=false`).

## Funciones

| Dónde | Qué hace |
|---|---|
| `/eventos` | Explorador público: búsqueda y filtros por distrito, fecha y precio. Lista todos los eventos abiertos. |
| `/e/<slug>` | Página del evento: campo y cancha, Google Maps, foto de la cancha y pago. |
| `/p/<código>` | Estado del pago para el jugador. |
| `/t/<slug>` | Torneo público: tabla de posiciones y partidos. |
| `/panel` | Eventos: crear, editar, reutilizar, cerrar, cancelar o eliminar, y aprobar pagos. |
| `/panel/torneos` | Torneos: equipos con logo opcional, calendario, resultados y tabla. |
| `/panel/finanzas` | Dinero cobrado por día, semana o mes, con el horario de cada partido. |
| `/panel/cobros` | Números de Yape y Plin, titular y QR. |

**Pago.** El número de operación y el monto se leen de la captura en el navegador y no se pueden editar. Si el monto no es igual a precio × cupos, el pago no se envía; el servidor lo vuelve a comprobar. Esa lectura ocurre en el dispositivo del jugador, así que no reemplaza la revisión: quien organiza confirma cada pago en su app.

**Cancelar y eliminar** piden confirmación dos veces. Un evento con pagos no se puede eliminar, solo cancelar, para conservar el registro del dinero.

**Torneos.** Todos contra todos, solo ida o ida y vuelta, de 2 a 16 equipos en una cancha. El tiempo por partido es automático según los equipos y la reserva (o se fija a mano), y nunca puede pasarse de la reserva. Ejemplo: 2 horas, 3 equipos, ida y vuelta → 6 partidos de 15 min con 1 min de descanso, 4 por equipo. Con resultados anotados no se pueden cambiar los equipos ni el formato.

Stack: Next.js 16 (React 19, TypeScript) en la raíz y PostgreSQL 17, desplegado en **AWS Amplify** (Node.js 24). No hay Python ni servidor aparte: la API son las rutas `src/app/api/**`.

```
src/app/         páginas y API (Next.js App Router)
src/server/      lógica de servidor: BD, sesión, Google, eventos, pagos (nunca se importa en el navegador)
src/components/  UI
src/lib/         código compartido: validaciones, formato, lectura de capturas
migrations/      SQL que Amplify aplica en cada deploy
amplify.jsonc    configuración de Amplify
```

## Desarrollo local (Docker)

Docker es solo para local: `docker/`, `start.sh`, `stop.sh` y `.dockerignore` están en `.gitignore` y no se suben.

```bash
./start.sh         # build de producción (como en Amplify) → http://localhost:3000
./start.sh dev     # modo desarrollo con recarga en caliente
./stop.sh          # detiene (los datos se conservan); ./stop.sh --reset borra la BD local
```

`start.sh` crea `.env` si no existe, levanta PostgreSQL 17 (puerto 5433), aplica migraciones y carga datos demo. En `/ingresar` aparece **«Entrar como demo»**, que solo funciona en localhost, así que puedes probar sin configurar Google.

Sin Docker para la app (solo la BD):

```bash
docker compose -f docker/docker-compose.yaml up -d db
npm install && npm run db:migrate && npm run db:seed && npm run dev
```

Verificación:

```bash
npm run lint && npm run typecheck
npm test                 # unitarias + integración (usa TEST_DATABASE_URL, una BD separada)
npm run build:amplify    # mismo build que Amplify → .amplify/
```

> **Si desaparecen `docker/`, `start.sh` o `stop.sh`:** pasa al cambiar a una rama que todavía los versiona (como `main` antes del merge) y volver. Recupéralos con `cp -R tmp/docker-respaldo/. .`. Deja de ocurrir cuando esta rama llegue a `dev`, `qa` y `main`.

## Ramas y despliegue

| Rama | Amplify | Base de datos |
|---|---|---|
| `feat/*` | — (solo local) | Docker |
| `dev` (y `qa`) | entorno `preview` | propia de la rama |
| `main` | entorno `production` | propia de producción |

Cada deploy aplica los archivos nuevos de `migrations/`. No edites una migración ya desplegada: crea otra.

Flujo: trabajar en `feat/...` → merge a `dev` (se despliega en preview) → merge a `main` (producción).

### Configurar Amplify (una sola vez)

1. **Crear la app.** En `console.aws.amazon.com/amplifygen3` ve a *Deploy from GitHub*, elige este repo y la rama `main`, deja el directorio raíz en `./` y pulsa *Create and Deploy*. Amplify lee `amplify.jsonc`, que define el build `npx adapter-nextjs build` y la base de datos.
2. **Crear el backend y la base de datos.** Con la CLI ([instalación](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)): `aws amplifygen3 deploy` desde `main`. Esto se hace solo la primera vez; después, cada push despliega y aplica `migrations/`.
3. **Desplegar `dev` y `qa` en preview:**
   ```bash
   aws amplifygen3 env edit --env preview --git-branch dev --git-branch qa --deploy-on-push enable
   ```
4. **Variables por entorno.** Repite con `--env preview` y la URL de preview:
   ```bash
   aws amplifygen3 var set APP_URL https://<tu-dominio-prod> --env production
   aws amplifygen3 var set AUTH_SECRET "$(openssl rand -hex 32)" --secret --env production
   aws amplifygen3 var set GOOGLE_CLIENT_ID <id> --env production
   aws amplifygen3 var set GOOGLE_CLIENT_SECRET <secreto> --secret --env production
   ```
   No definas `DATABASE_URL`, `ALLOW_DEV_LOGIN` ni `SEED_DEMO_DATA` en Amplify. La app se conecta a la base de datos de Amplify con su conector oficial, y el acceso demo queda desactivado.
5. **Google OAuth.** En Google Cloud Console ve a *APIs y servicios → Credenciales → Crear ID de cliente OAuth (Aplicación web)*. Agrega como *URI de redireccionamiento autorizado*, por entorno:
   - `http://localhost:3000/api/auth/google/callback`
   - `https://<url-preview>/api/auth/google/callback`
   - `https://<url-produccion>/api/auth/google/callback`

### Costo (plan Basic de Amplify)

Para no salir del plan gratuito:

- Hay solo 6 tablas. La tabla de posiciones, los horarios de los partidos y las finanzas se calculan al vuelo.
- Las capturas se comprimen en el navegador a unos 100 KB y se borran 7 días después del evento (`RECEIPT_RETENTION_DAYS`). El registro del pago se conserva.
- No hay tareas programadas: la limpieza corre cuando cualquier organizador abre su panel.
- Las fotos de cancha (hasta 300 KB) y los logos (hasta 60 KB) se comprimen en el navegador.
- El QR, las fotos y los logos se sirven con caché de CDN.
- La lectura de capturas (OCR) corre en el celular del jugador, no en el servidor.

## Seguridad

- **Sesión:** cookie `HttpOnly` firmada; no se usa LocalStorage. Se invalida subiendo `session_version`.
- **Propiedad de los datos:** `organizer_id` siempre sale de la sesión, nunca del navegador.
- **CSRF:** las mutaciones exigen el header `x-altoque` y validan el origen.
- **Páginas públicas:** no exponen correos, documentos completos ni capturas.
- **Capturas:** se validan por sus bytes. El número de operación es único por organizador y medio de pago, para evitar capturas repetidas.
- **Validación de pagos:** no hay verificación bancaria automática. Quien organiza confirma cada pago en su app de Yape o Plin.
- **Base de datos:** RLS activado en todas las tablas, así la Data API de Amplify no las expone.
