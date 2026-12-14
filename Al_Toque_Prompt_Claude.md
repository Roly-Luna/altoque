# AL TOQUE — Construcción completa de una plataforma web para organizar pichangas y torneos

Actúa como un equipo senior de desarrollo de software compuesto por un arquitecto de software, desarrollador Full Stack, especialista en PostgreSQL, DevOps, diseñador UI/UX y analista de producto SaaS.

Tu objetivo es diseñar e implementar desde cero **Al Toque**, una plataforma web para organizar pichangas, partidos de fútbol 7 y torneos amateur en Perú.

No quiero solamente una landing page ni un prototipo estático. Quiero una primera versión funcional, navegable y conectada a una base de datos PostgreSQL real, que pueda ejecutar completamente en mi computadora mediante Docker y un único script `start.sh`.

---

# 1. Identidad del producto

**Nombre:** Al Toque

**Eslogan:** Tu pichanga, al toque.

**Concepto:** Una plataforma que permite a cualquier persona organizar sus pichangas, gestionar participantes, controlar inscripciones y pagos, administrar equipos y partidos, y compartir los resultados con los jugadores.

La experiencia debe ser sencilla para alguien que solamente quiere organizar un partido, pero suficientemente completa para organizadores que administran eventos deportivos todas las semanas.

El producto debe transmitir rapidez, organización, confianza y comunidad.

Público inicial: organizadores de pichangas y torneos amateur en Perú, especialmente fútbol 7.

Idioma inicial: español.

Moneda: soles peruanos (PEN).

Zona horaria: America/Lima.

---

# 2. Objetivo principal del MVP

Construir una plataforma donde existan dos experiencias principales:

**A. Organizador**

Tiene un dashboard privado donde puede:
- Crear y administrar eventos deportivos.
- Publicar convocatorias.
- Configurar fecha, hora, sede y precio.
- Definir cupos y participantes.
- Configurar sus métodos de pago Yape y Plin.
- Revisar comprobantes de pago.
- Aprobar o rechazar pagos.
- Crear equipos y asignar jugadores.
- Crear partidos y registrar resultados.
- Consultar ingresos y participantes.
- Descargar reportes.

**B. Jugador**

Puede:
- Crear una cuenta.
- Explorar eventos públicos.
- Inscribirse a una pichanga.
- Consultar los detalles de su inscripción.
- Ver los datos de pago del organizador.
- Adjuntar su comprobante.
- Consultar el estado de validación.
- Ver equipos, partidos y resultados.
- Compartir los eventos con sus amigos.

No implementar funcionalidades decorativas que no funcionen. Los botones, formularios, filtros, tablas, menús y acciones deben estar conectados a lógica real.

---

# 3. Stack tecnológico obligatorio

Utiliza tecnologías modernas, estables y compatibles entre sí.

**Frontend:**
- Next.js con App Router.
- React.
- TypeScript.
- Tailwind CSS.
- Componentes reutilizables.
- Lucide React para iconografía.
- React Hook Form y Zod para formularios y validaciones.

**Backend:**
- Backend integrado en el mismo proyecto Next.js.
- Route Handlers para API.
- Servicios y módulos de dominio independientes.
- Validaciones del lado del servidor.
- Autorización centralizada.
- Manejo consistente de errores.

**Base de datos:**
- PostgreSQL 17.
- Prisma ORM.
- Migraciones versionadas.
- Seed de datos de demostración.
- Índices y restricciones de integridad.

**Infraestructura local:**
- Docker.
- Docker Compose.
- Dockerfile propio.
- Volúmenes persistentes.
- Healthchecks.
- Red interna de Docker.

No utilizar Supabase, Firebase, MongoDB ni servicios cloud para esta primera versión.

No crear microservicios.

La aplicación debe ser un **monolito modular**: una única aplicación web con frontend, API, autenticación, lógica de negocio y acceso a datos. PostgreSQL será el único servicio de infraestructura adicional obligatorio.

No crear un contenedor independiente para frontend y otro para backend. Deben ejecutarse como una única aplicación desplegable.

---

# 4. Arquitectura del proyecto

Utiliza una estructura ordenada, mantenible y preparada para GitHub.

Estructura orientativa:

```text
al-toque/
│
├── frontend/
│   ├── app/
│   │   ├── (public)/
│   │   ├── (auth)/
│   │   ├── dashboard/
│   │   ├── events/
│   │   ├── matches/
│   │   ├── profile/
│   │   ├── api/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   │
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   ├── events/
│   │   ├── dashboard/
│   │   └── forms/
│   │
│   ├── hooks/
│   ├── lib/
│   ├── styles/
│   ├── public/
│   ├── types/
│   ├── .gitignore
│   └── README.md
│
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   │
│   ├── src/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── users/
│   │   │   ├── organizers/
│   │   │   ├── events/
│   │   │   ├── participants/
│   │   │   ├── payments/
│   │   │   ├── teams/
│   │   │   ├── matches/
│   │   │   ├── reports/
│   │   │   └── subscriptions/
│   │     │
│   │   ├── services/
│   │   ├── middleware/
│   │   ├── validators/
│   │   ├── utils/
│   │   └── config/
│   │
│   ├── .gitignore
│   └── README.md
│
├── docker/
│   ├── Dockerfile
│   ├── docker-compose.yaml
│   └── init/
│
├── scripts/
│   ├── wait-for-db.sh
│   └── healthcheck.sh
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   └── USER_FLOWS.md
│
├── .env.example
├── .gitignore
├── start.sh
├── stop.sh
├── package.json
└── README.md
```

Puedes ajustar esta estructura si existe una alternativa técnicamente mejor, pero conserva la separación lógica entre frontend, backend, infraestructura y documentación.

IMPORTANTE: Aunque frontend y backend tengan carpetas separadas, ambos deben formar parte de la misma aplicación Next.js y del mismo proceso de ejecución.

No crear un backend HTTP independiente.

El código del backend debe estar organizado en módulos que puedan importarse desde los Route Handlers del frontend. Nunca importar módulos del backend directamente en componentes que se ejecutan en el navegador.

---

# 5. Diseño visual y experiencia de usuario

El diseño es una prioridad.

Quiero una interfaz profesional, minimalista, moderna y fácil de entender.

**Paleta visual:**
- Verde oscuro como color principal.
- Verde claro para acciones secundarias y estados positivos.
- Blanco y gris muy claro para el tema claro.
- Gris carbón y verde oscuro para el tema oscuro.
- Contraste suficiente en todos los elementos.

Referencias de dirección visual: productos SaaS modernos, dashboards financieros y plataformas deportivas profesionales.

No quiero:
- Gradientes excesivos.
- Efectos de vidrio innecesarios.
- Tarjetas por todas partes.
- Sombras exageradas.
- Animaciones que distraigan.
- Emojis como iconos de navegación.
- Interfaces que parezcan generadas automáticamente.
- Gráficos decorativos sin utilidad.

Quiero una interfaz limpia, consistente y funcional.

## Tema claro y oscuro

Implementar ambos temas desde el inicio.

Agregar un selector de apariencia accesible desde el encabezado o menú de usuario.

El tema seleccionado debe persistir entre sesiones utilizando LocalStorage.

Usar variables CSS o tokens de diseño para evitar duplicar estilos.

Verificar:
- Legibilidad.
- Contraste.
- Estados hover.
- Inputs.
- Tablas.
- Modales.
- Dropdowns.
- Gráficos.
- Estados de pago.

## Responsive

Diseñar mobile-first.

Los jugadores utilizarán principalmente celulares.

Los organizadores podrán utilizar computadoras, tablets y celulares.

El dashboard debe adaptarse correctamente a todas las resoluciones.

---

# 6. Páginas y rutas

Implementa como mínimo las siguientes páginas.

## Página pública

`/`

Landing page de Al Toque.

Debe incluir:
- Header con logotipo.
- Navegación sencilla.
- Botón iniciar sesión.
- Botón crear cuenta.
- Mensaje principal: "Tu pichanga, al toque".
- Explicación breve del producto.
- Beneficios para organizadores.
- Beneficios para jugadores.
- Eventos disponibles de demostración.
- CTA para comenzar a organizar.
- Footer.

## Autenticación

`/login`

`/register`

`/forgot-password`

Implementar:
- Registro con nombre completo, correo y contraseña.
- Verificación de formato de correo.
- Contraseñas seguras.
- Inicio de sesión.
- Cierre de sesión.
- Recuperación de contraseña con un flujo preparado para un proveedor de correo.
- Mensajes de error claros.

Para el entorno local, proporcionar un mecanismo de demostración de recuperación de contraseña sin enviar correos reales.

No limitar el registro exclusivamente a Gmail.

## Dashboard del organizador

`/dashboard`

Mostrar:
- Eventos activos.
- Próximos partidos.
- Participantes registrados.
- Pagos pendientes de revisión.
- Ingresos registrados.
- Eventos recientes.
- Acciones rápidas.
- Gráfico de resumen mensual, si existen datos suficientes.

No inventar métricas: calcularlas a partir de PostgreSQL.

## Gestión de eventos

`/dashboard/events`

`/dashboard/events/new`

`/dashboard/events/[id]`

`/dashboard/events/[id]/participants`

`/dashboard/events/[id]/payments`

`/dashboard/events/[id]/teams`

`/dashboard/events/[id]/matches`

Permitir crear, consultar, editar, publicar, cancelar y cerrar eventos.

Cada evento debe incluir:
- Nombre.
- Descripción.
- Imagen opcional.
- Deporte.
- Modalidad.
- Fecha.
- Hora de inicio.
- Hora de finalización.
- Sede.
- Dirección.
- Precio de inscripción.
- Cantidad máxima de participantes.
- Cantidad de equipos.
- Capacidad por equipo.
- Estado del evento.
- Organizador responsable.

Estados posibles:
- Borrador.
- Publicado.
- En curso.
- Finalizado.
- Cancelado.

## Página pública del evento

`/events/[slug]`

Debe ser accesible sin iniciar sesión.

Mostrar:
- Nombre del evento.
- Organizador.
- Fecha y horario.
- Ubicación.
- Precio.
- Cupos disponibles.
- Descripción.
- Estado de inscripción.
- Equipos, si están configurados.
- Fixture, si existe.
- Resultados.
- Botón para inscribirse.
- Botón para compartir por WhatsApp.

No exponer información privada de los participantes.

## Perfil

`/profile`

Permitir modificar:
- Nombre completo.
- Teléfono.
- Foto opcional.
- Distrito opcional.
- Posición de juego opcional.
- Pie dominante opcional.
- Nivel deportivo opcional.

---

# 7. Autenticación y usuarios

Implementar autenticación propia con PostgreSQL.

Utilizar:
- Contraseñas con hash seguro mediante Argon2id o bcrypt.
- Cookies HttpOnly.
- Cookies Secure en producción.
- SameSite apropiado.
- Expiración y renovación de sesiones.
- Protección contra CSRF según el mecanismo de sesión.
- Validación del lado del servidor.
- Control de acceso por roles.

Roles iniciales:
- PLAYER.
- ORGANIZER.
- ADMIN.

Un usuario puede ser jugador y también organizador.

No duplicar cuentas cuando un jugador comienza a organizar eventos.

No guardar contraseñas, tokens de autenticación ni sesiones en LocalStorage.

---

# 8. Multitenancy y aislamiento de datos

La plataforma debe estar preparada para varios organizadores independientes.

Implementar un modelo multitenant con PostgreSQL compartido.

Cada organizador debe acceder exclusivamente a los eventos, participantes, pagos, equipos y datos que le corresponden.

Utilizar:
- organizer_id en entidades privadas.
- Relaciones y restricciones de integridad.
- Autorización en cada operación.
- Consultas filtradas por el organizador autenticado.
- Validaciones de pertenencia de recursos.
- Pruebas para evitar acceso cruzado entre organizadores.

No confiar en organizer_id enviado desde el navegador.

Obtener la identidad y los permisos desde la sesión autenticada.

Los datos públicos de eventos deben exponerse mediante consultas específicas que devuelvan únicamente información autorizada.

No devolver teléfonos, correos ni comprobantes en endpoints públicos.

---

# 9. Modelo de datos PostgreSQL

Diseñar un esquema relacional normalizado.

Como mínimo, contemplar:

- User
- Profile
- Organizer
- OrganizerMember
- Plan
- Subscription
- PlatformOrder
- Event
- EventParticipant
- Team
- TeamPlayer
- Match
- Goal
- PaymentMethod
- ParticipantPayment
- PaymentReceipt
- EventExport
- WaitlistEntry
- AuditLog

Definir correctamente:
- Claves primarias.
- Claves foráneas.
- Índices.
- Restricciones.
- Enumeraciones.
- Fechas.
- Montos en unidades monetarias adecuadas, evitando errores de precisión.
- Relaciones y reglas de eliminación.

Los eventos y sus pagos deben pertenecer al organizador correspondiente.

Implementar estados de inscripción y pago claramente diferenciados.

Utilizar transacciones para reservar cupos y evitar que dos usuarios obtengan simultáneamente el último cupo.

Implementar reservas temporales con expiración y liberación automática cuando corresponda.

La lista de espera debe permitir incorporar participantes cuando se libera un cupo.

Las migraciones deben estar versionadas y ejecutarse automáticamente al iniciar la aplicación.

---

# 10. LocalStorage y PostgreSQL

Esta separación es obligatoria.

**PostgreSQL es la fuente de verdad.**

Guardar en PostgreSQL:
- Usuarios.
- Perfiles.
- Sesiones persistentes del lado del servidor, si corresponde.
- Organizadores.
- Eventos.
- Participantes.
- Inscripciones.
- Pagos.
- Comprobantes.
- Equipos.
- Partidos.
- Goles.
- Resultados.
- Suscripciones.
- Reportes.
- Auditoría.

**LocalStorage se utiliza únicamente para:**
- Preferencia de tema claro u oscuro.
- Preferencias visuales no sensibles.
- Estado de elementos de interfaz que se puedan recuperar.
- Filtros temporales, cuando sea conveniente.
- Avisos que el usuario haya descartado.

No utilizar LocalStorage para almacenar:
- Usuarios como fuente de autenticación.
- Contraseñas.
- Tokens de sesión.
- Comprobantes.
- Datos bancarios.
- Pagos confirmados.
- Cupos.
- Resultados oficiales.
- Datos que deban compartirse entre dispositivos.

La aplicación debe seguir funcionando correctamente aunque LocalStorage esté vacío o se borre.

---

# 11. Inscripciones y pagos Yape / Plin

El MVP debe permitir que los organizadores configuren sus propios métodos de pago.

Cada organizador puede registrar:
- Tipo de método: Yape o Plin.
- Nombre del titular.
- Número asociado.
- Código QR o imagen de pago.
- Estado de activación.

Flujo del jugador:

1. Entra al evento.
2. Selecciona inscribirse.
3. Inicia sesión o crea su cuenta.
4. Confirma su inscripción.
5. Consulta el método de pago del organizador.
6. Realiza el pago externamente.
7. Adjunta una captura de su comprobante.
8. Opcionalmente ingresa el número de operación.
9. La inscripción queda pendiente de validación.
10. El organizador revisa el comprobante.
11. Aprueba o rechaza el pago.
12. El jugador visualiza el resultado.

Estados de pago:
- PENDING.
- APPROVED.
- REJECTED.
- REFUNDED.

La validación será manual en el MVP.

IMPORTANTE:
Una imagen de Yape o Plin y un número de operación no garantizan que el dinero haya llegado. No simular una verificación bancaria automática.

Los pagos de inscripción deben llegar directamente al organizador. La plataforma no debe recibir ni custodiar ese dinero.

Los comprobantes deben almacenarse de manera privada y no exponerse mediante enlaces públicos permanentes.

Para el entorno local, implementar almacenamiento persistente mediante un volumen Docker, con validación de archivos, tamaño máximo y tipos MIME permitidos.

Separar los pagos de inscripción de los pagos que el organizador realiza a Al Toque por usar el SaaS.

---

# 12. Equipos, partidos y resultados

Permitir al organizador:
- Crear equipos.
- Definir nombres y colores.
- Configurar capacidades.
- Asignar jugadores.
- Mover jugadores entre equipos.
- Crear partidos.
- Definir fecha y hora.
- Registrar goles.
- Asociar goles a jugadores cuando corresponda.
- Registrar resultados.
- Finalizar partidos.

Mostrar:
- Marcador.
- Equipos.
- Estado del partido.
- Horario.
- Resultados.
- Tabla de posiciones cuando exista un formato de torneo compatible.

Implementar una vista pública para consultar partidos y resultados.

No es necesario implementar streaming ni un algoritmo avanzado para equilibrar equipos en el MVP.

---

# 13. Funcionalidades adicionales importantes

Incluir en el MVP cuando sea viable:

**Eventos recurrentes**
- Permitir duplicar un evento.
- Facilitar la creación de pichangas semanales.

**Lista de espera**
- Cuando un evento está lleno, permitir apuntarse.
- Liberar el cupo cuando se cancela una inscripción.
- Notificar o mostrar quién puede ocupar el siguiente cupo.

**Compartir por WhatsApp**
- Generar un enlace público del evento.
- Preparar un mensaje de convocatoria.
- Abrir WhatsApp con el mensaje y enlace.

**Reportes**
- Resumen de participantes.
- Estados de pago.
- Ingresos registrados.
- Equipos.
- Resultados.
- Exportación CSV y PDF.

**Retención de datos**
- Preparar un mecanismo para que los eventos finalizados puedan exportarse.
- Mantener disponibles los reportes durante siete días.
- Preparar un proceso de limpieza de datos operativos y comprobantes según la política de retención.
- No eliminar automáticamente registros financieros que deban conservarse por obligaciones legales.
- Documentar las reglas de retención y permitir probarlas localmente sin borrar datos reales accidentalmente.

---

# 14. Monetización

Preparar la arquitectura para dos modalidades:

**Evento individual**
- S/ 10 antes de IGV.
- S/ 11.80 incluido IGV, tomando como referencia una tasa del 18%.

**Plan Pro**
- S/ 40 mensuales antes de IGV.
- S/ 47.20 incluido IGV.

El precio es una propuesta inicial, no una integración de cobro ya autorizada.

Mostrar los planes y sus beneficios.

No implementar cobros reales ni inventar confirmaciones de pago de la plataforma.

Preparar el modelo de datos para órdenes y suscripciones, pero permitir que el MVP funcione con un plan de demostración.

---

# 15. Docker y ejecución local

Esta parte es CRÍTICA.

Quiero ejecutar todo el proyecto con un único comando:

```bash
./start.sh
```

No quiero instalar PostgreSQL manualmente en mi computadora.

No quiero tener que ejecutar comandos independientes para levantar frontend, backend y base de datos.

Docker Compose debe levantar:
1. PostgreSQL.
2. La aplicación web Al Toque.

La aplicación web incluye frontend y backend dentro del mismo contenedor.

## Dockerfile

Crear:

`docker/Dockerfile`

Debe:
- Usar una imagen oficial de Node.js LTS compatible con la versión de Next.js.
- Instalar dependencias de forma reproducible.
- Compilar la aplicación.
- Utilizar una etapa de build y otra de runtime.
- Ejecutarse con un usuario no root.
- Exponer el puerto de la aplicación.
- Incluir un healthcheck.
- Optimizar el tamaño de imagen.
- No incluir secretos.

## Docker Compose

Crear:

`docker/docker-compose.yaml`

Servicios mínimos:

**db**
- Imagen PostgreSQL 17 Alpine.
- Variables de entorno desde `.env`.
- Volumen persistente para datos.
- Healthcheck con `pg_isready`.
- Red interna.
- No publicar PostgreSQL en todas las interfaces de red.
- Opcionalmente publicar `5433:5432` en localhost para herramientas externas, evitando conflictos con instalaciones locales.

**app**
- Construir desde `docker/Dockerfile`.
- Exponer la web en `http://localhost:3000`.
- Conectarse a PostgreSQL utilizando el nombre del servicio Docker `db`.
- Esperar a que PostgreSQL esté healthy.
- Ejecutar migraciones antes de iniciar Next.js.
- Tener healthcheck HTTP.
- Reiniciarse automáticamente cuando corresponda.

Configurar correctamente la red y los volúmenes.

No depender de servicios externos para iniciar la aplicación.

## Variables de entorno

Crear `.env.example` con todas las variables necesarias.

Por ejemplo:

```env
NODE_ENV=development

APP_PORT=3000

POSTGRES_DB=al_toque
POSTGRES_USER=al_toque
POSTGRES_PASSWORD=change_this_local_password

DATABASE_URL=postgresql://al_toque:change_this_local_password@db:5432/al_toque?schema=public

AUTH_SECRET=replace_with_a_long_random_secret

APP_URL=http://localhost:3000

UPLOAD_DIR=/app/uploads
```

Ajustar las variables a la implementación real.

No versionar `.env`.

El README debe explicar cómo copiar `.env.example` a `.env`.

## Script start.sh

Crear el archivo en la raíz:

`start.sh`

Debe ser ejecutable.

Debe utilizar:

```bash
#!/usr/bin/env sh
set -eu
```

Debe:
1. Cambiar automáticamente al directorio raíz del repositorio.
2. Verificar que Docker esté instalado.
3. Verificar que Docker Compose esté disponible.
4. Comprobar que Docker esté funcionando.
5. Crear `.env` desde `.env.example` si todavía no existe, con un aviso.
6. Construir y levantar los contenedores.
7. Esperar a que todos estén saludables.
8. Mostrar mensajes claros de error si algún servicio falla.
9. Imprimir las direcciones de acceso.
10. Permitir pasar argumentos adicionales a Docker Compose.

Utilizar como referencia de ejecución:

```bash
docker compose -f docker/docker-compose.yaml up --build -d --wait
```

El script debe gestionar correctamente errores y no indicar que el proyecto está listo si la aplicación no está healthy.

Al finalizar debe mostrar:

```text
========================================
          AL TOQUE ESTA LISTO
========================================

Web:
http://localhost:3000

Base de datos:
PostgreSQL - servicio db

Prisma Studio:
Disponible mediante el comando documentado en README.

Comandos útiles:

Ver contenedores:
docker compose -f docker/docker-compose.yaml ps

Ver logs:
docker compose -f docker/docker-compose.yaml logs -f app

Detener:
./stop.sh

========================================
```

No asumir que los puertos están libres: documentar cómo cambiarlos.

## Script stop.sh

Crear un script para detener los contenedores sin eliminar los datos persistidos.

Debe ejecutar Docker Compose `down`, sin `-v`.

Documentar por separado el procedimiento para eliminar los volúmenes cuando se quiera reiniciar completamente la base de datos.

---

# 16. GitHub y documentación

El proyecto estará versionado en GitHub.

Crear obligatoriamente:

- `.gitignore` en la raíz.
- `frontend/.gitignore`.
- `backend/.gitignore`.
- `README.md` en la raíz.
- `frontend/README.md`.
- `backend/README.md`.
- `.env.example`.

Los `.gitignore` deben cubrir:
- node_modules.
- .next.
- dist.
- build.
- coverage.
- archivos `.env`.
- logs.
- archivos temporales.
- archivos de sistema.
- secretos.
- archivos de comprobantes y uploads locales.
- archivos generados por Prisma cuando corresponda.

No ignorar archivos de migración que deban versionarse.

No subir contraseñas, credenciales ni datos privados.

## README principal

Debe explicar:
- Qué es Al Toque.
- Tecnologías.
- Arquitectura.
- Requisitos.
- Instalación.
- Configuración.
- Ejecución con `./start.sh`.
- Acceso a la web.
- Usuarios de demostración.
- Datos de prueba.
- Comandos Docker.
- Migraciones.
- Seed.
- Reinicio de base de datos.
- Solución de errores frecuentes.

## README frontend

Explicar:
- Estructura.
- Componentes.
- Páginas.
- Temas.
- Configuración.
- Desarrollo.
- Build.

## README backend

Explicar:
- Arquitectura modular.
- Prisma.
- PostgreSQL.
- Entidades.
- Migraciones.
- Autenticación.
- Autorización.
- API.
- Validaciones.
- Seed.
- Pruebas.

---

# 17. Datos de demostración

Al levantar el proyecto por primera vez debe existir información suficiente para explorar la plataforma.

Crear un seed idempotente.

Incluir:
- Un administrador.
- Dos organizadores.
- Varios jugadores.
- Varios eventos.
- Participantes.
- Pagos en distintos estados.
- Equipos.
- Partidos.
- Resultados.

Incluir una cuenta de demostración para organizador y otra para jugador.

Documentar sus credenciales exclusivamente para el entorno local.

Nunca usar credenciales de demostración en producción.

Los eventos de prueba deben mostrar nombres y ubicaciones coherentes con Lima, Perú.

El dashboard debe calcular sus estadísticas usando esos registros reales.

---

# 18. Seguridad y calidad

Implementar:
- Validación Zod en las entradas.
- Sanitización cuando corresponda.
- Control de permisos.
- Protección de rutas privadas.
- Hash seguro de contraseñas.
- Cookies HttpOnly.
- Protección contra acceso a datos de otros organizadores.
- Validación de archivos subidos.
- Límites de tamaño.
- Manejo centralizado de errores.
- Consultas parametrizadas mediante Prisma.
- Logs sin información sensible.
- Restricciones de integridad en PostgreSQL.

Evitar:
- SQL inseguro.
- Contraseñas en texto plano.
- Secretos en el repositorio.
- Autorización exclusivamente en frontend.
- Exposición de datos personales.
- Confirmación ficticia de pagos.
- Duplicación de lógica de negocio.
- Componentes gigantes.
- Datos estáticos fingiendo ser información real.

---

# 19. Pruebas

Implementar pruebas para los flujos principales.

Como mínimo:

1. Registro e inicio de sesión.
2. Creación de organizador.
3. Creación de evento.
4. Publicación de evento.
5. Inscripción de jugador.
6. Control de cupos.
7. Prevención de doble reserva.
8. Envío de comprobante.
9. Aprobación y rechazo de pago.
10. Creación de equipos.
11. Registro de partidos.
12. Registro de resultados.
13. Restricciones multitenant.
14. Persistencia después de reiniciar Docker.
15. Preferencia de tema en LocalStorage.

Ejecutar lint, comprobación TypeScript, pruebas y build antes de finalizar.

---

# 20. Referencia de ejecución Docker

Puedes consultar este repositorio mío exclusivamente para comprender el estilo de ejecución y organización de Docker:

https://github.com/Roly-Luna/grupoz-hackathon-ai-pucp-2026

En particular, puedes revisar:
- `start.sh`.
- `stop.sh`.
- `docker/docker-compose.yaml`.
- `docker/Dockerfile` del frontend.
- `README.md`.

Quiero un mecanismo parecido en cuanto a facilidad de ejecución, healthchecks, persistencia, logs y documentación.

**RESTRICCIÓN ABSOLUTA:** ese repositorio es únicamente una referencia conceptual y de orquestación. No reutilices su código, componentes, lógica, modelos de datos, dependencias, configuración de servicios, estructura de negocio ni implementación técnica. Al Toque debe construirse desde cero y utilizar exclusivamente la arquitectura definida en este documento.

---

# 21. Orden de implementación

Trabaja en el siguiente orden:

**Fase 1 — Arquitectura**
- Revisar el entorno de trabajo.
- Crear la estructura.
- Configurar Next.js y TypeScript.
- Configurar Prisma.
- Diseñar el esquema PostgreSQL.
- Crear Dockerfile y Docker Compose.
- Implementar `start.sh` y `stop.sh`.

**Fase 2 — Infraestructura funcional**
- Arrancar PostgreSQL.
- Ejecutar migraciones.
- Configurar seed.
- Levantar Next.js.
- Verificar healthchecks.
- Comprobar persistencia de datos.

**Fase 3 — Producto**
- Landing page.
- Registro e inicio de sesión.
- Perfiles.
- Dashboard.
- Creación y gestión de eventos.
- Inscripciones.
- Pagos manuales.
- Equipos y partidos.
- Resultados.
- Reportes.

**Fase 4 — Diseño y experiencia**
- Tema claro.
- Tema oscuro.
- Responsive.
- Accesibilidad.
- Estados de carga.
- Mensajes de error.
- Estados vacíos.
- Confirmaciones de acciones.

**Fase 5 — Validación**
- Ejecutar pruebas.
- Verificar seguridad.
- Verificar multitenancy.
- Comprobar persistencia.
- Probar reinicio de contenedores.
- Verificar que `./start.sh` funciona desde cero.

---

# 22. Criterios de aceptación

No consideres terminado el proyecto hasta cumplir todo lo siguiente:

- La aplicación se puede levantar desde cero mediante `./start.sh`.
- PostgreSQL funciona dentro de Docker.
- Frontend y backend funcionan como una única aplicación monolítica.
- Los datos persisten al detener y volver a iniciar Docker.
- Las migraciones se ejecutan correctamente.
- Existen datos de demostración.
- Se puede registrar e iniciar sesión.
- Un organizador puede crear y publicar un evento.
- Un jugador puede inscribirse.
- Se puede adjuntar un comprobante.
- El organizador puede validar pagos manualmente.
- Se pueden administrar equipos y partidos.
- Se pueden registrar resultados.
- El dashboard obtiene sus datos desde PostgreSQL.
- Los usuarios no pueden consultar información privada de otros organizadores.
- LocalStorage solamente guarda preferencias no sensibles.
- El tema claro y oscuro funcionan correctamente.
- La web es responsive.
- Existe documentación completa.
- Todos los archivos necesarios para GitHub están organizados.
- No hay botones principales sin funcionalidad.
- No hay errores de TypeScript, lint o build.

---

# 23. Instrucciones finales de trabajo

No te limites a responder con un plan o una explicación.

**Implementa el proyecto completo en el entorno de trabajo.**

Antes de crear código, revisa el entorno y comprueba si existe algún proyecto previo. No sobrescribas archivos importantes sin inspeccionarlos.

Construye el MVP de forma progresiva y verifica cada fase.

Si una funcionalidad avanzada pone en riesgo la ejecución del MVP, prioriza una versión funcional y documenta la ampliación pendiente.

No inventes integraciones bancarias, servicios externos ni datos de producción.

No utilices servicios cloud para esta primera versión.

No cambies el nombre Al Toque.

No cambies PostgreSQL por LocalStorage.

No dividas la aplicación en microservicios.

No entregues únicamente archivos de ejemplo.

**El resultado final debe ser un proyecto real, organizado, funcional y preparado para subir a GitHub.**

La experiencia de ejecución debe ser tan sencilla como:

```bash
git clone <repositorio>
cd al-toque
chmod +x start.sh stop.sh
./start.sh
```

Y después abrir:

`http://localhost:3000`

Al finalizar, presenta:
1. Resumen de lo implementado.
2. Árbol de directorios.
3. Tecnologías utilizadas.
4. Comando para iniciar.
5. Credenciales locales de demostración.
6. Direcciones disponibles.
7. Pruebas ejecutadas y resultados.
8. Funcionalidades pendientes, si las hubiera.

**Prioridad máxima: que Al Toque funcione de verdad en local con PostgreSQL y Docker, y que todo pueda levantarse con un solo `start.sh`.**
