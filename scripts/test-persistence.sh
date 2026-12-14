#!/usr/bin/env sh
# =============================================================================
# Prueba de persistencia: los datos (PostgreSQL) y los archivos subidos
# (volumen de uploads) deben sobrevivir a:
#   1. reinicio del contenedor de la app (docker restart)
#   2. ./stop.sh + ./start.sh
#
# Requiere que Al Toque esté levantado (./start.sh). Crea un usuario de prueba
# con correo único en la base de datos LOCAL. Uso: ./scripts/test-persistence.sh
# =============================================================================
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT_DIR"

COMPOSE="docker compose --env-file .env -f docker/docker-compose.yaml"
APP_PORT=$(grep -E '^APP_PORT=' .env 2>/dev/null | tail -n 1 | cut -d '=' -f 2- || true)
BASE="http://localhost:${APP_PORT:-3000}"
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
JAR="$WORK/cookies.txt"
EMAIL="persistencia-$(date +%s)@test.local"
PASSWORD="Persistencia123"

fail() { printf '\n[FALLO] %s\n' "$1" >&2; exit 1; }
ok() { printf '[OK] %s\n' "$1"; }

wait_healthy() {
  i=0
  until curl -fsS "$BASE/api/health" >/dev/null 2>&1; do
    i=$((i + 1))
    [ "$i" -le 60 ] || fail "La app no respondió en $BASE/api/health"
    sleep 2
  done
}

post_json() { # ruta, json
  curl -sS -o "$WORK/out.json" -w '%{http_code}' -b "$JAR" -c "$JAR" \
    -H 'Content-Type: application/json' -H 'x-altoque-request: 1' -H "Origin: $BASE" \
    -X POST --data "$2" "$BASE$1"
}

login_and_check() { # etapa
  rm -f "$JAR"
  code=$(post_json /api/auth/login "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")
  [ "$code" = "200" ] || fail "($1) no se pudo iniciar sesión con el usuario creado (HTTP $code)"
  code=$(curl -sS -o "$WORK/profile.json" -w '%{http_code}' -b "$JAR" "$BASE/api/profile")
  [ "$code" = "200" ] && grep -q '"district":"Miraflores"' "$WORK/profile.json" \
    || fail "($1) el perfil guardado no se encontró"
  code=$(curl -sS -o "$WORK/avatar.png" -w '%{http_code}' -b "$JAR" "$BASE/api/profile/avatar")
  [ "$code" = "200" ] && cmp -s "$WORK/avatar.png" "$WORK/original.png" \
    || fail "($1) el archivo subido no se conservó (HTTP $code)"
  ok "$1: usuario, perfil y archivo subido siguen disponibles"
}

wait_healthy

# --- Datos de prueba -------------------------------------------------------------
printf '%s' 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' \
  | base64 -d > "$WORK/original.png" 2>/dev/null \
  || printf '%s' 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' | base64 -D > "$WORK/original.png"

code=$(post_json /api/auth/register "{\"fullName\":\"Prueba Persistencia\",\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")
[ "$code" = "200" ] || [ "$code" = "201" ] || fail "registro falló (HTTP $code): $(cat "$WORK/out.json")"
code=$(curl -sS -o "$WORK/out.json" -w '%{http_code}' -b "$JAR" -c "$JAR" -X PATCH \
  -H 'Content-Type: application/json' -H 'x-altoque-request: 1' -H "Origin: $BASE" \
  --data '{"fullName":"Prueba Persistencia","district":"Miraflores"}' "$BASE/api/profile")
[ "$code" = "200" ] || fail "actualizar perfil falló (HTTP $code): $(cat "$WORK/out.json")"
code=$(curl -sS -o "$WORK/out.json" -w '%{http_code}' -b "$JAR" -c "$JAR" \
  -H 'x-altoque-request: 1' -H "Origin: $BASE" \
  -F "file=@$WORK/original.png;type=image/png" "$BASE/api/profile/avatar")
case "$code" in 200|201) ;; *) false ;; esac || fail "subir foto falló (HTTP $code): $(cat "$WORK/out.json")"
ok "datos creados ($EMAIL)"

# --- 1. Reinicio del contenedor de la app ----------------------------------------------
docker restart al-toque-app >/dev/null
wait_healthy
login_and_check "tras docker restart"

# --- 2. stop.sh + start.sh ------------------------------------------------------------
./stop.sh >/dev/null
./start.sh >/dev/null
wait_healthy
login_and_check "tras ./stop.sh y ./start.sh"

printf '\nPersistencia verificada.\n'
