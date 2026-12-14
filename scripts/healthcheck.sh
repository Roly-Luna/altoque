#!/usr/bin/env sh
# Healthcheck del contenedor de la app: /api/health responde 200 solo si
# Next.js está arriba y la base de datos responde.
set -eu

PORT="${PORT:-3000}"
node -e '
  fetch("http://127.0.0.1:" + process.argv[1] + "/api/health", { signal: AbortSignal.timeout(4000) })
    .then((r) => process.exit(r.ok ? 0 : 1))
    .catch(() => process.exit(1));
' "$PORT"
