#!/bin/sh
# Se ejecuta solo la primera vez que se inicializa el volumen de PostgreSQL.
# Crea una base de datos separada para las pruebas automatizadas, de modo que
# las pruebas nunca toquen los datos de la base principal.
set -eu

TEST_DB="${POSTGRES_DB}_test"

exists=$(psql -tA --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -c "SELECT 1 FROM pg_database WHERE datname = '${TEST_DB}'")

if [ "$exists" != "1" ]; then
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
    -c "CREATE DATABASE \"${TEST_DB}\" OWNER \"${POSTGRES_USER}\""
  echo "Base de datos de pruebas ${TEST_DB} creada."
fi
