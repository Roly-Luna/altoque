#!/usr/bin/env sh
# Arranque del contenedor de la app:
#   1. espera a PostgreSQL
#   2. aplica las migraciones versionadas (prisma migrate deploy)
#   3. carga datos de demostración si SEED_DEMO_DATA=true (seed idempotente)
#   4. inicia Next.js
set -eu

cd /app

/app/scripts/wait-for-db.sh

echo "[al-toque] Aplicando migraciones de base de datos..."
node backend/node_modules/prisma/build/index.js migrate deploy --config backend/prisma.config.ts

if [ "${SEED_DEMO_DATA:-false}" = "true" ]; then
  echo "[al-toque] Cargando datos de demostración (idempotente, solo entorno local)..."
  node backend/dist/seed.mjs
else
  echo "[al-toque] SEED_DEMO_DATA no es 'true': se omiten los datos de demostración."
fi

echo "[al-toque] Iniciando aplicación en el puerto ${PORT:-3000}..."
exec "$@"
