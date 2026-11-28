#!/bin/sh
# Cria o usuário da aplicação e o banco do Cluvino (roda só na primeira subida do volume).
# POR QUE: a API não usa o superusuário. O usuário dela não é superusuário, não cria bancos nem papéis
# e só conecta no banco do Cluvino. Uma injeção de SQL não vira controle do servidor inteiro (S4).
# A senha vem de SENHA_DB_APP ou, em produção, do arquivo em SENHA_DB_APP_FILE (secrets do Docker).
set -eu
if [ -n "${SENHA_DB_APP_FILE:-}" ]; then SENHA_DB_APP="$(cat "$SENHA_DB_APP_FILE")"; fi
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
  -v senha="$SENHA_DB_APP" <<'SQL'
create role cluvino_app login password :'senha' nosuperuser nocreatedb nocreaterole noinherit;
create database cluvino owner cluvino_app;
revoke connect on database postgres from public;
revoke connect on database template1 from public;
SQL
