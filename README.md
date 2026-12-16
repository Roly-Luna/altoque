# Al Toque ⚽

Cobra tus pichangas por Yape o Plin, sin perseguir a nadie.

- **Organizadores** entran con correo y contraseña o Google, crean o reutilizan partidos y torneos, validan pagos y ven sus finanzas.
- **Jugadores** exploran sin cuenta en `/` o por WhatsApp. Al unirse inician sesión, vuelven al partido, indican cuántos juegan, pagan y suben la captura. La misma cuenta sirve para organizar.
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

**Pago.** El servidor lee operación, monto y, para Yape, código de seguridad de tres dígitos. No acepta esos valores del formulario. Comprueba el monto y evita operaciones duplicadas por organizador y medio mientras se conserva la inscripción. El OCR no acredita el depósito: hay que cotejarlo en la app antes de aprobar. Los pagos nuevos están vinculados a la cuenta del jugador; los antiguos mantienen su enlace.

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

## Desarrollo local

Usa Node 24 y PostgreSQL 17. Conserva tu `.env` o parte de `.env.example` si aún no existe.
Configura `APP_URL=http://localhost:3000`, `AUTH_SECRET` aleatorio de al menos 32 caracteres y `DATABASE_URL` local.
`TEST_DATABASE_URL` debe apuntar a otra base desechable: las pruebas recrean el esquema `public`.

```bash
npm ci
npm run db:migrate
# Opcional en local: npm run db:seed y ALLOW_DEV_LOGIN=true
npm run dev
```

Verificación:

```bash
npm run lint && npm run typecheck
npm test                 # unitarias + integración (usa TEST_DATABASE_URL, una BD separada)
npm run build:amplify    # mismo build que Amplify → .amplify/
```

## Ramas y despliegue

| Rama | Amplify | Base de datos |
|---|---|---|
| `feat/*` | — (solo local) | Docker |
| `dev` (y `qa`) | entorno `preview` | propia de la rama |
| `main` | entorno `production` | propia de producción |

Cada deploy aplica los archivos nuevos de `migrations/`. No edites una migración ya desplegada: crea otra.

Flujo: trabajar en `feat/...` → merge a `dev` (se despliega en preview) → merge a `main` (producción).

### App existente en Amplify

No vuelvas a crear la app. En Deployments confirma `dev` en preview y `main` en production con despliegue automático. En Environment variables configura por entorno y en runtime `AUTH_SECRET` (secreto distinto, estable, mínimo 32 caracteres) y `APP_URL` (origen HTTPS real, sin ruta). Google es opcional: solo se muestra con ambos valores. No uses el mismo `APP_URL` para ramas con URLs diferentes. El `.env` local no se sube. `APP_URL` no crea dominios: utiliza el asignado por AWS o uno propio verificado en Domains.

Antes de publicar, respalda los datos: abrir `/panel` activa el archivo irreversible de partidos antiguos. Valida primero en `dev`: `/api/health` debe responder 200; ante 503 comprueba configuración, migraciones y conexión del backend en Logs. Prueba registro, enlace compartido, captura real, revisión desde otra cuenta, tabla y finanzas antes de promover a `main`. Repite allí las comprobaciones.

### Configuración inicial de una app nueva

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

Según [AWS](https://aws.amazon.com/amplify/pricing/), Basic incluye 1 GB y 100 BCU-h por backend, 5 vCPU-h de hosting y dos entornos por app. Al agotar una cuota se pausa el recurso. Revisa consumo, especialmente CPU de OCR y almacenamiento; limitar a 1 BCU no limita las horas mensuales.

- Una tabla adicional guarda el resumen por partido. Al abrir `/panel` se archivan hasta 25 partidos propios finalizados hace al menos 168 horas sin pagos pendientes. Se eliminan inscripciones, documentos, capturas y detalles; permanecen importes, fechas, estado y conteos. Sin visitas o con pagos pendientes la limpieza se difiere. No se eliminan torneos.
- Las fotos de cancha (hasta 300 KB) y los logos (hasta 60 KB) se comprimen en el navegador.
- El QR, las fotos y los logos se sirven con caché de CDN.
- El navegador comprime comprobantes a 350 KB como máximo. El servidor usa Tesseract con modelo español local sin API de pago.

## Seguridad

- **Sesión:** cookie `HttpOnly` firmada; no se usa LocalStorage. Se invalida subiendo `session_version`.
- **Propiedad de los datos:** `organizer_id` siempre sale de la sesión, nunca del navegador.
- **CSRF:** las mutaciones exigen el header `x-altoque` y validan el origen.
- **Páginas públicas:** no exponen correos, documentos completos ni capturas.
- **Capturas:** se validan por sus bytes. El número de operación es único por organizador y medio de pago, para evitar capturas repetidas.
- **Validación de pagos:** no hay verificación bancaria automática. Quien organiza confirma cada pago en su app de Yape o Plin.
- **Base de datos:** RLS activado en todas las tablas, así la Data API de Amplify no las expone.
