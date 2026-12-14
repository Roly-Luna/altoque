# Al Toque — frontend

Proyecto Next.js 16 (App Router) que contiene la interfaz **y** las rutas de API de Al Toque. La lógica de negocio vive en [`../backend/src`](../backend/README.md) y se ejecuta en el mismo proceso del servidor; el código compartido (validaciones Zod, etiquetas y formatos) está en [`../shared`](../shared).

Las dependencias se instalan en la **raíz** del repositorio (`npm install` en la raíz); este directorio no tiene `package.json` propio.

## Estructura

```text
frontend/
├── app/
│   ├── (public)/          landing, /events, /events/[slug], /matches, /pricing
│   ├── (auth)/            /login, /register, /forgot-password, /reset-password
│   ├── profile/           perfil del jugador, mis inscripciones, envío de comprobantes
│   ├── dashboard/         panel del organizador (eventos, pagos, métodos de pago, planes)
│   │   └── events/[id]/   resumen, editar, participantes, pagos, equipos, partidos, reportes
│   ├── admin/             resumen de la plataforma (rol ADMIN)
│   ├── dev/mailbox/       bandeja de correo local (solo si ENABLE_DEV_MAILBOX=true)
│   ├── api/               Route Handlers (API REST interna)
│   ├── layout.tsx         layout raíz, fuente Inter local y script anti-destello de tema
│   ├── error.tsx, not-found.tsx
├── components/
│   ├── ui/                botones, campos, badges, diálogos, menús, pestañas, alertas
│   ├── layout/            cabecera, navegación móvil, pie, menú de usuario, selector de tema
│   ├── events/            tarjetas y detalle de eventos, cupos, inscripción, resultados, compartir
│   ├── forms/             login, registro, recuperación, formulario de evento, selector de archivos
│   ├── profile/           perfil, foto, envío de comprobante, cancelar inscripción
│   └── dashboard/         tablas y paneles del organizador, gráfico mensual
├── hooks/                 useAction (mutaciones con toast), useLocalPreference
├── lib/                   cliente de API, sesión en Server Components, tema, utilidades
├── styles/globals.css     tokens de diseño (claro/oscuro) con Tailwind CSS 4
├── proxy.ts               redirección temprana de rutas privadas sin cookie
├── instrumentation.ts     arranca el mantenimiento periódico (reservas vencidas, lista de espera)
└── tests/                 pruebas del tema / LocalStorage
```

## Páginas

| Ruta | Quién | Qué hace |
|---|---|---|
| `/` | todos | Presentación y próximos eventos reales de la BD |
| `/events`, `/events/[slug]` | todos | Búsqueda con filtros (distrito, fecha, precio); detalle con cupos, inscripción, lista de espera, pago Yape/Plin, equipos, partidos, tabla y compartir por WhatsApp |
| `/matches` | todos | Partidos próximos y resultados recientes |
| `/pricing` | todos | Planes (S/ 10 + IGV y S/ 40 + IGV). Sin cobros reales |
| `/profile`, `/profile/registrations[/id]` | jugador | Perfil, inscripciones, envío y estado de comprobantes |
| `/dashboard/*` | organizador | Estadísticas, eventos, validación de pagos, métodos de pago, equipos, partidos, reportes CSV/PDF, planes |
| `/admin` | admin | Totales de la plataforma |

Los Server Components leen datos llamando directamente a los servicios del backend (sin HTTP). Los componentes de cliente (`"use client"`) **nunca** importan `@backend/*`: llaman a `/api/*` mediante `lib/api-client.ts`. ESLint lo impide con `no-restricted-imports`.

## Temas

- Claro, oscuro o "sistema", con el selector de la cabecera.
- La preferencia se guarda **solo** en LocalStorage (`altoque.theme`). Es una preferencia no sensible; las sesiones viven en una cookie HttpOnly y en PostgreSQL.
- Un script en línea aplica el tema antes del primer pintado para evitar destellos (`lib/theme.ts`).
- Los colores se definen como tokens en `styles/globals.css` (`--color-*`) con variantes para `.dark`.

Otras preferencias en LocalStorage: el último filtro de búsqueda de eventos y avisos descartados. Nada más.

## Configuración

Las variables de entorno se leen del `.env` de la raíz (ver [README principal](../README.md#configuración)). `next.config.ts`:

- `output: "standalone"` para la imagen Docker.
- `turbopack.root` y `outputFileTracingRoot` apuntan a la raíz del repo para compilar `backend/` y `shared/`.
- Cabeceras de seguridad (`X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`).

Alias de TypeScript: `@/*` → `frontend/`, `@backend/*` → `backend/src/`, `@shared/*` → `shared/`.

## Desarrollo

Desde la raíz del repositorio, con PostgreSQL levantado:

```bash
npm install
docker compose --env-file .env -f docker/docker-compose.yaml up -d db --wait
npm run db:migrate && npm run db:seed
npm run dev        # http://localhost:3000
```

`npm run dev` usa `scripts/with-host-env.mjs`, que toma `.env` pero conecta a `DATABASE_URL_HOST` (localhost:5433) y guarda archivos en `./uploads`.

## Build

```bash
npm run build      # prisma generate + next build frontend + scripts empaquetados
npm run lint
npm run typecheck
```

La imagen Docker ([`docker/Dockerfile`](../docker/Dockerfile)) ejecuta el mismo `npm run build` y copia la salida standalone (`frontend/.next/standalone`).
