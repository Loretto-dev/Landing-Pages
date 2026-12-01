#!/usr/bin/env bash
# Testa as migrations e as regras de estoque num Postgres local descartavel.
# Uso: bash supabase/tests/run.sh   (precisa de psql e de um Postgres rodando; veja o README)
set -euo pipefail
cd "$(dirname "$0")"
export PGUSER="${PGUSER:-postgres}" PGHOST="${PGHOST:-localhost}" PGPASSWORD="${PGPASSWORD:-postgres}"
DB="vr_teste_$$"
psql -qc "create database $DB" postgres
trap 'psql -qc "drop database if exists $DB" postgres >/dev/null' EXIT
export PGDATABASE="$DB"
psql -q -v ON_ERROR_STOP=1 -f stub_supabase.sql
for f in ../migrations/*.sql; do echo "aplicando $(basename "$f")"; psql -q -v ON_ERROR_STOP=1 -f "$f"; done
psql -q -v ON_ERROR_STOP=1 -f testes.sql
psql -q -v ON_ERROR_STOP=1 -c "drop schema testes cascade"
psql -q -v ON_ERROR_STOP=1 -f testes_catalogo.sql
psql -q -v ON_ERROR_STOP=1 -c "drop schema testes cascade"
psql -q -v ON_ERROR_STOP=1 -f testes_loja.sql
psql -q -v ON_ERROR_STOP=1 -c "drop schema testes cascade"
psql -q -v ON_ERROR_STOP=1 -f testes_canais.sql
bash concorrencia.sh
