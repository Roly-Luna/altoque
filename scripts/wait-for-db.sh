#!/usr/bin/env sh
# Espera a que PostgreSQL acepte conexiones usando DATABASE_URL.
# Docker Compose ya espera a que "db" esté healthy; esto cubre reinicios y
# arranques fuera de Compose. Uso: scripts/wait-for-db.sh [segundos_max]
set -eu

TIMEOUT="${1:-${DB_WAIT_TIMEOUT:-60}}"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "[wait-for-db] Falta DATABASE_URL." >&2
  exit 1
fi

echo "[wait-for-db] Esperando a PostgreSQL (máximo ${TIMEOUT}s)..."
elapsed=0
until node -e '
  const { Client } = require("pg");
  const c = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 3000 });
  c.connect().then(() => c.query("SELECT 1")).then(() => c.end()).then(() => process.exit(0)).catch(() => process.exit(1));
' >/dev/null 2>&1; do
  elapsed=$((elapsed + 2))
  if [ "$elapsed" -ge "$TIMEOUT" ]; then
    echo "[wait-for-db] PostgreSQL no respondió en ${TIMEOUT}s." >&2
    exit 1
  fi
  sleep 2
done
echo "[wait-for-db] PostgreSQL disponible."
