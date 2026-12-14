#!/usr/bin/env sh
# =============================================================================
# Al Toque — detiene los contenedores SIN borrar los datos.
# Los volúmenes (base de datos y archivos subidos) se conservan: al volver a
# ejecutar ./start.sh todo sigue ahí.
#
# Para borrar TODO y empezar de cero (irreversible), ver README → "Reiniciar
# la base de datos desde cero":
#   docker compose -f docker/docker-compose.yaml down -v
# =============================================================================
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$ROOT_DIR"

command -v docker >/dev/null 2>&1 || { echo "[ERROR] Docker no está instalado." >&2; exit 1; }
docker info >/dev/null 2>&1 || { echo "[ERROR] Docker no está en ejecución." >&2; exit 1; }

ENV_ARGS=""
[ -f .env ] && ENV_ARGS="--env-file .env"

# shellcheck disable=SC2086
docker compose $ENV_ARGS -f docker/docker-compose.yaml down "$@"

echo "[al-toque] Contenedores detenidos. Los datos persisten en los volúmenes al-toque-postgres-data y al-toque-uploads-data."
