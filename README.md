# Al Toque Fútbol ⚽

Cobra tus pichangas por Yape o Plin, sin perseguir a nadie.

- **Organizadores** entran con Google o con correo y contraseña (una cuenta por correo), crean o **reutilizan** versus y torneos, validan los pagos y ven sus finanzas.
- **Jugadores** no crean cuenta: encuentran el versus en `/eventos` o por su link, ponen sus datos, eligen cuántos juegan (los invitados sin nombre quedan como «Invitado 1, 2…»), pagan con Yape o Plin y suben la captura.
- **Sin reservas**: el cupo solo se ocupa al enviar el pago. Si se rechaza, se libera.
- **15 días gratis** para las cuentas nuevas. Después, plan mensual o pase por versus o torneo, pagado por Yape o Plin a la empresa.

## Funciones

| Dónde | Qué hace |
|---|---|
| `/eventos` | Explorador público: búsqueda y filtros por distrito, fecha y precio. Lista todos los versus abiertos. |
| `/e/<slug>` | Página del versus: campo y cancha, Google Maps, foto de la cancha y pago. |
| `/p/<código>` | Estado del pago para el jugador y la lista de quiénes van. |
| `/t/<slug>` | Torneo público: marcador en vivo, tabla de posiciones y partidos. |
| `/panel` | Versus: crear, editar, reutilizar, cerrar o eliminar, y aprobar pagos. |
| `/panel/torneos` | Torneos: equipos con logo opcional, calendario, resultados y tabla. |
| `/panel/finanzas` | Dinero cobrado por día, semana o mes, con el horario de cada partido. |
| `/panel/cobros` | Números de Yape y Plin, titular y QR. |
| `/panel/plan` | Plan del organizador: estado, precios, pago con captura e historial. |
| `/admin` | **Solo la empresa:** aprobar pagos de planes, ver organizadores (regalar o quitar días de prueba y pases, o eliminar la cuenta), eliminar cualquier versus o torneo (`/admin/versus`), y definir Yape, Plin, QR, precios y días de prueba gratis. |
| `/precios`, `/ayuda` | Precios públicos y preguntas frecuentes. |
| `/terminos`, `/privacidad` | Términos y condiciones, y política de privacidad (Ley N.º 29733). |

**Pago.** El número de operación y el monto se leen de la captura en el navegador y no se pueden editar. Si el monto no es igual a precio × cupos, el pago no se envía; el servidor lo vuelve a comprobar. Esa lectura ocurre en el dispositivo del jugador, así que no reemplaza la revisión: quien organiza confirma cada pago en su app.

La lectura hace varias pasadas sobre la captura y separa el «S/» de las cifras por su tamaño, para no leer «S/ 310» como «51310». Si una cifra menor al total tiene más respaldo que el total, el pago no pasa.

**Pagos repetidos.** El jugador solo da su nombre (y el de sus invitados) y, si quiere, su correo. Si ya hay alguien con ese nombre en el partido, se le pregunta si es otra persona antes de enviar. Un número de operación no se puede usar dos veces con la misma organizadora, aunque cambie Yape/Plin, los ceros iniciales o los puntos. El lector reconoce capturas de Yape, Plin y de apps de bancos (Interbank, BBVA, Scotiabank y otros), incluso códigos con letras como `F8E2E61CB89D`.

**Lectura con IA.** Si está `ADAPTION_API_KEY`, el servidor lee la captura con IA (Adaption Labs; prueba en orden `gemma-4-26b-a4b-it`, `gemma-4-31b-it`, `qwen4-35b-a3b` y `deepseek-v4.1-flash-1017`, hasta 25 s). La lectura vuelve firmada y atada a esa imagen, y al enviar el pago el servidor usa esos valores, no los del navegador. Si la IA no responde, se usa el OCR del navegador como antes.

**Dron y fotos.** Al crear el evento se marca si habrá dron o fotos; sale en la página del evento y en el anuncio (📹 DRON, 📸 FOTOS). «Más información» sirve para todo lo demás.

**Avisos.** Llegan correos a quien organiza por cada pago («nuevo pago por validar»), al jugador si dejó su correo («recibimos tu pago» y luego «ya estás en la lista» o el motivo del rechazo) y a la empresa por cada pago de plan. La página `/p/<código>` se actualiza sola mientras el pago está por validar.

**Compartir.** El anuncio es corto (🗓️ día, 🕖 hora, 📍 lugar, 🗺️ Maps, 💰 precio, 🆚 equipos, 🔥 cupos, link) y **no lleva el Yape ni el Plin**: todos pagan desde el link. La «Lista de jugadores» sale al estilo de los grupos: numera a quienes pagaron ✅, a quienes faltan ⏳, los arqueros 🧤, los cupos libres y, al final, el rival que pagó completo (🆚). Se manda por WhatsApp o se copia.

**Equipos y arqueros.** Un evento tiene de 2 a 8 equipos (2 por defecto), con nombre opcional. Si un equipo ya pagó completo por fuera, se marca y sus cupos (cupos ÷ equipos) quedan reservados: por el link solo se inscriben los demás. El jugador marca 🧤 si va al arco (él o sus invitados) y quien organiza lo cambia con un toque. «Sortear equipos» reparte la lista en los equipos libres, un arquero por equipo.

**Jugadores a mano.** Para quien pagó en efectivo o por fuera: «Agregar jugador» lo suma a la lista como pagado (método «Pagó directo», sin captura). En Finanzas sale como «Directo». Se puede quitar; los pagos con captura no se borran, se rechazan.

**Quiénes van.** La página del evento y la del pago del jugador muestran la lista con el nombre corto («Carlos R.»), ✅/⏳ y 🧤, sin correos, montos ni capturas. Al aprobar un pago, el correo al jugador incluye esa lista. Los links usan `api.whatsapp.com/send`, que conserva los emojis (`wa.me` los cambiaba por «�» en algunos equipos).

**Eliminar** pide confirmación dos veces y es definitivo: borra el versus o torneo de la base de datos con sus jugadores, pagos, capturas y fotos, y su link deja de existir. No queda rastro en el panel, en Finanzas ni en las métricas. No hay «cancelar»: si no se juega, se elimina.

**Torneos.** Todos contra todos, solo ida o ida y vuelta, de 2 a 16 equipos en una cancha. El tiempo por partido es automático según los equipos y la reserva (o se fija a mano), y nunca puede pasarse de la reserva. Ejemplo: 2 horas, 3 equipos, ida y vuelta → 6 partidos de 15 min con 1 min de descanso, 4 por equipo. Con resultados anotados no se pueden cambiar los equipos ni el formato.

**Torneo en vivo.** «Empezar en vivo» pone el partido 0 – 0 y corre el horario para que empiece ahora; «+ Gol» y «−» actualizan el marcador y «Terminar partido» lo cierra (el partido en vivo no cuenta en la tabla hasta terminar). El día del torneo, la página pública muestra el partido en juego con minuto y tiempo restante, el próximo partido y un aviso «¡GOOOL!», y se actualiza sola. El horario se ajusta con «Empieza ahora», ±1 min, +5 min o «A tiempo», y «Reiniciar resultados» limpia las pruebas.

**Prueba gratis.** La empresa elige en Ajustes cuántos días gratis tienen las cuentas nuevas (15 al inicio; `TRIAL_DAYS` solo se usa si falta ese ajuste) y puede aplicarlo a quienes están en prueba ahora. Quien ya estaba en prueba conserva sus días. En Organizadores, «Ajustar» regala o quita días y regala pases. La portada, `/precios`, `/ingresar` y `/ayuda` muestran el valor real: la portada y la ayuda se rehacen como mucho una vez por minuto y, recién desplegadas, usan un texto sin número hasta la primera actualización.

**Logos.** Se ponen al crear el torneo o versus, o después; en el propio celular se quita el fondo (opcional) y se centra. Sin logo, cada equipo recibe un escudo de forma y color distintos. Al terminar el último partido aparece el podio con una imagen para descargar.

**Funciones extra del versus** (opcionales, se prenden al crear o después): «Armar equipos» (sorteo con un arquero por equipo, o mover a cada jugador) y «Anotar el marcador».

**Jugadores que aún no pagan.** Quien organiza los anota sin ocupar cupo: la prioridad es de quien paga. Con «Ya pagó» reciben su cupo; si pagan por el link con el mismo nombre, el pago reemplaza la anotación.

## Planes y cuenta de la empresa

| Plan | Precio inicial | Incluye |
|---|---|---|
| Mensual | S/ 15 | Versus y torneos ilimitados por un mes |
| Pase por versus | S/ 4 | Crear 1 versus, no vence |
| Pase por torneo | S/ 10 | Crear 1 torneo, no vence |

Son precios de lanzamiento: el aviso «Precio de lanzamiento» sale mientras el mensual cueste S/ 15 o menos (`plan-cards.tsx`).

1. La cuenta del dueño está fija en `src/server/env.ts` (`OWNER_EMAIL`) y siempre ve `/admin`. Para sumar otras, pon sus correos en `OWNER_EMAILS`. Solo vale entrar con el correo ya confirmado (Google o contraseña).
2. En `/admin/ajustes` registra el Yape o Plin de la empresa y, si quieres, cambia los precios. **Mientras no haya un número registrado, no se cobra a nadie.**
3. El organizador paga, sube su captura en `/panel/plan` y el pago aparece en `/admin`. Al aprobarlo, el plan se activa.

Sin plan solo se bloquea **crear**: los versus ya publicados siguen cobrando. Pagar antes del vencimiento suma días, no los pierde. Si se elimina un versus antes de jugarse, su pase se devuelve. No hay cobro automático ni verificación bancaria: la empresa confirma cada pago en su app.

Stack: Next.js 16 (React 19, TypeScript) en la raíz y PostgreSQL 17, desplegado en **AWS Amplify** (Node.js 24). No hay Python ni servidor aparte: la API son las rutas `src/app/api/**`.

```
src/app/         páginas y API (Next.js App Router)
src/server/      lógica de servidor: BD, sesión, Google, versus, pagos (nunca se importa en el navegador)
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

`start.sh` crea `.env` si no existe, levanta PostgreSQL 17 (puerto 5433), aplica migraciones y carga datos demo. En `/ingresar` aparecen **«Como demo»** (organizador) y **«Como empresa»** (`/admin`), que solo funcionan en localhost.

Las cuentas con correo usan en local un emulador del servicio de Amplify (`tests/support/auth-emulator.mjs`). No envía correos reales: se leen en `http://localhost:3010/correos`.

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

Cada deploy aplica los archivos nuevos de `migrations/`. No edites, renombres ni borres una migración ya aplicada: el despliegue se detiene. Para cambiar algo, crea otra con fecha posterior.

Flujo: trabajar en `feat/...` → merge a `dev` (se despliega en preview) → merge a `main` (producción).

> **`dev` tiene otra versión de las cuentas.** No la unas con `main` hasta actualizarla con lo que hay en `main`.

### Si algo no sale bien al desplegar

| Qué pasa | Qué hacer |
|---|---|
| `already-applied migration … is missing` | A la rama le falta una migración que esa base ya aplicó. Recupera el archivo con el mismo nombre y contenido. |
| *Create deployment* falla en `preview` sin dar motivo | Sube un commit a la rama: preview se despliega solo con cada push. |
| Se ve el diseño antiguo | Recarga con Cmd + Shift + R. El navegador puede guardar las páginas fijas hasta 1 hora. |
| Cambiaste una variable y no hace efecto | Falta un despliegue nuevo. Revisa `/api/health`. |
| Hay que volver atrás | *Instant rollback* recupera la web, pero no deshace los cambios de la base de datos. |
| La base no responde tras días sin uso | En el plan Basic se pausa a los 7 días de inactividad. Reactívala con `aws amplifygen3 backend resume`. |

Quien creó su cuenta con contraseña en la versión anterior (`20261216230000_accounts`) debe registrarse otra vez con el mismo correo y confirmarlo: conserva sus versus.

### Configurar Amplify (una sola vez)

1. **Crear la app.** En `console.aws.amazon.com/amplifygen3` ve a *Deploy from GitHub*, elige este repo y la rama `main`, deja el directorio raíz en `./` y pulsa *Create and Deploy*. Amplify lee `amplify.jsonc`, que define el build `npx adapter-nextjs build` y la base de datos.
2. **Crear el backend y la base de datos.** Con la CLI ([instalación](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)): `aws amplifygen3 deploy --env production` desde `main` (sin `--env`, la CLI usa `preview`). Esto se hace solo la primera vez; después, cada push despliega y aplica `migrations/`.
3. **Desplegar `dev` y `qa` en preview:**
   ```bash
   aws amplifygen3 env edit --env preview --git-branch dev --git-branch qa --deploy-on-push enable
   ```
4. **Variables por entorno.** Repite con `--env preview` y la URL de preview:
   ```bash
   aws amplifygen3 var set AUTH_SECRET "$(openssl rand -hex 32)" --secret --env production
   aws amplifygen3 var set GOOGLE_CLIENT_ID <id> --env production
   aws amplifygen3 var set GOOGLE_CLIENT_SECRET <secreto> --secret --env production
   ```
   **Opcionales** (sin ellas la app funciona; `/api/health` muestra `features`):
   ```bash
   # Más cuentas con acceso a /admin, además del dueño (separadas por coma).
   aws amplifygen3 var set OWNER_EMAILS <otro-correo> --env production
   ```
   ```bash
   # Correos de avisos de pagos. Ej. con Gmail: activa la verificación en 2 pasos y crea una
   # «contraseña de aplicación» en myaccount.google.com/apppasswords (no es tu contraseña normal).
   aws amplifygen3 var set SMTP_HOST smtp.gmail.com --env production
   aws amplifygen3 var set SMTP_PORT 465 --env production
   aws amplifygen3 var set SMTP_USER <tu-correo> --env production
   aws amplifygen3 var set SMTP_PASS <contraseña-de-aplicación> --secret --env production
   aws amplifygen3 var set MAIL_FROM "Al Toque Fútbol <tu-correo>" --env production
   ```
   ```bash
   # Lectura de capturas con IA (Adaption Labs). Sin esta clave se usa el OCR del navegador.
   aws amplifygen3 var set ADAPTION_API_KEY <clave> --secret --env production
   ```
   Gmail permite unos 500 correos al día. Amplify solo envía los correos de la cuenta (confirmación y contraseña), no los avisos de la app.

   `APP_URL` solo hace falta con dominio propio; si no, se usa la URL que asigna Amplify. **Un cambio de variables se aplica en el siguiente deploy.** Después abre `/api/health`: dice qué variable falta, sin mostrar valores.

   No definas `DATABASE_URL`, `ALLOW_DEV_LOGIN` ni `SEED_DEMO_DATA` en Amplify. La app se conecta a la base de datos de Amplify con su conector oficial, y el acceso demo queda desactivado.
5. **Google OAuth.** En Google Cloud Console ve a *APIs y servicios → Credenciales → Crear ID de cliente OAuth (Aplicación web)*. Agrega como *URI de redireccionamiento autorizado*, por entorno:
   - `http://localhost:3000/api/auth/google/callback`
   - `https://<url-preview>/api/auth/google/callback`
   - `https://<url-produccion>/api/auth/google/callback`

6. **Correo y contraseña.** No hay nada que configurar: el bloque `backend.auth` de `amplify.jsonc` lo activa en el deploy. Amplify envía los correos de confirmación y de cambio de contraseña, con un límite aproximado de 100 por día por cuenta.

### Métricas y errores

- **`/admin/metricas`**: uso de la app (visitas, cuentas, versus, torneos y pagos).
- **`/admin/errores`**: errores del servidor y del navegador, agrupados.
- **Consola de Amplify → Monitoring → Hosting compute logs**: el registro completo del servidor.
- **Consola de Amplify → Monitoring → Metrics**: tráfico y errores 4xx/5xx.

### Costo (plan Basic de Amplify)

Para no salir del plan gratuito:

- Hay pocas tablas propias (`event_finance_archive` y `deleted_items` vienen de versiones anteriores, están vacías y no se usan). La tabla de posiciones, los horarios de los partidos y las finanzas se calculan al vuelo.
- Las capturas se comprimen en el navegador a unos 100 KB.
- **Limpieza** (`src/server/cleanup.ts`): 7 días después del versus o torneo (`RECEIPT_RETENTION_DAYS`) se borran solo las imágenes: capturas, foto de la cancha y logos (queda el escudo de respaldo). Las capturas de planes, 7 días después de revisarlas. Versus, torneos, pagos, montos y el QR de cobro se conservan.
- También se podan las métricas: visitas a los 90 días, errores 30 días después de la última vez, actividad de organizadores a los 400 días y contadores a los 2 años.
- No hay tareas programadas: la limpieza corre al abrir un panel, como mucho una vez por hora por instancia.
- Las fotos de cancha (hasta 300 KB) y los logos (hasta 60 KB) se comprimen en el navegador.
- El QR, las fotos y los logos se sirven con caché de CDN.
- La lectura de capturas (OCR) corre en el celular del jugador, no en el servidor.

> El borrado de fotos, logos y capturas de planes empieza el 29/12/2026 (`IMAGES_FROM` en `src/server/cleanup.ts`); hasta entonces el panel lo avisa. Un torneo con partidos pendientes conserva sus logos hasta 60 días.

## Seguridad

- **Sesión:** cookie `HttpOnly` firmada; no se usa LocalStorage. Se invalida subiendo `session_version`.
- **Contraseñas:** las guarda el servicio de cuentas de Amplify (Better Auth) como hash en la base de datos de la app, nunca en claro. Mínimo 10 caracteres, con correo confirmado. Cambiarla cierra las sesiones abiertas.
- **Empresa:** `/admin` y su API exigen que la sesión sea del dueño o de un correo de `OWNER_EMAILS`, siempre confirmado.
- **Propiedad de los datos:** `organizer_id` siempre sale de la sesión, nunca del navegador.
- **CSRF:** las mutaciones exigen el header `x-altoque` y validan el origen.
- **Páginas públicas:** no exponen correos, correos de jugadores ni capturas.
- **Jugadores:** no se pide documento. El correo del jugador solo lo ve quien organiza.
- **Correos:** si el envío falla o tarda más de 6 s, el pago igual se guarda; el error queda en los logs.
- **Capturas:** se validan por sus bytes. El número de operación es único por organizador y medio de pago, para evitar capturas repetidas.
- **Validación de pagos:** no hay verificación bancaria automática. Quien organiza confirma cada pago en su app de Yape o Plin.
- **Base de datos:** RLS activado en todas las tablas, así la Data API de Amplify no las expone.
