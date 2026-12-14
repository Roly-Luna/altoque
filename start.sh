#!/usr/bin/env sh
# =============================================================================
# Al Toque — levanta todo el proyecto (PostgreSQL + aplicación) con Docker.
# Uso: ./start.sh [argumentos extra para "docker compose up"]
#   ej.: ./start.sh --force-recreate
# =============================================================================
set -eu

# 1. Ir a la raíz del repositorio (donde está este script).
ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$ROOT_DIR"

COMPOSE_FILE="docker/docker-compose.yaml"

fail() {
  printf '\n[ERROR] %s\n' "$1" >&2
  exit 1
}

info() {
  printf '[al-toque] %s\n' "$1"
}

# 2. Docker instalado.
command -v docker >/dev/null 2>&1 \
  || fail "Docker no está instalado. Instálalo desde https://docs.docker.com/get-docker/ y vuelve a intentarlo."

# 3. Docker Compose (plugin v2) disponible.
docker compose version >/dev/null 2>&1 \
  || fail "Docker Compose v2 no está disponible (se necesita el comando 'docker compose')."

# 4. Docker en ejecución.
docker info >/dev/null 2>&1 \
  || fail "Docker no está en ejecución. Abre Docker Desktop (o inicia el servicio de Docker) y vuelve a intentarlo."

# 5. Crear .env desde .env.example si no existe.
if [ ! -f .env ]; then
  [ -f .env.example ] || fail "No existe .env.example; no se puede crear .env."
  cp .env.example .env
  # Genera un AUTH_SECRET aleatorio en lugar del valor de ejemplo.
  SECRET=$(od -An -N32 -tx1 /dev/urandom | tr -d ' \n')
  if [ -n "$SECRET" ]; then
    sed "s/^AUTH_SECRET=.*/AUTH_SECRET=${SECRET}/" .env > .env.tmp && mv .env.tmp .env
  fi
  chmod 600 .env 2>/dev/null || true
  info "AVISO: no existía .env; se creó a partir de .env.example con un AUTH_SECRET aleatorio."
  info "       Revisa .env si necesitas cambiar puertos o contraseñas locales."
fi

# Lee una variable de .env (sin ejecutar el archivo).
env_value() {
  value=$(grep -E "^$1=" .env 2>/dev/null | tail -n 1 | cut -d '=' -f 2- | tr -d '"' | tr -d "'" || true)
  if [ -n "$value" ]; then printf '%s' "$value"; else printf '%s' "$2"; fi
}
APP_PORT=$(env_value APP_PORT 3000)

# 6-7. Construir, levantar y esperar a que todo esté healthy.
info "Construyendo y levantando los contenedores (la primera vez puede tardar varios minutos)..."
if ! docker compose --env-file .env -f "$COMPOSE_FILE" up --build -d --wait --wait-timeout 300 "$@"; then
  printf '\n' >&2
  docker compose --env-file .env -f "$COMPOSE_FILE" ps >&2 || true
  printf '\nÚltimos logs de la aplicación:\n' >&2
  docker compose --env-file .env -f "$COMPOSE_FILE" logs --tail 60 app >&2 || true
  fail "Al Toque no quedó saludable. Revisa los logs de arriba o ejecuta: docker compose -f $COMPOSE_FILE logs -f app
        Si el puerto ${APP_PORT} o el de PostgreSQL están ocupados, cámbialos en .env (APP_PORT, DB_HOST_PORT)."
fi

# 8. Doble verificación: no declarar "listo" si la app no está healthy.
APP_CONTAINER=$(docker compose --env-file .env -f "$COMPOSE_FILE" ps -q app)
[ -n "$APP_CONTAINER" ] || fail "No se encontró el contenedor de la aplicación."
STATUS=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$APP_CONTAINER")
[ "$STATUS" = "healthy" ] || fail "La aplicación está en estado '$STATUS'. Ejecuta: docker compose -f $COMPOSE_FILE logs -f app"

# 9. Direcciones de acceso.
cat <<EOF

========================================
          AL TOQUE ESTA LISTO
========================================

Web:
http://localhost:${APP_PORT}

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
EOF
