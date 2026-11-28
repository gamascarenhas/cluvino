#!/bin/sh
# Backup do banco: um por dia, comprimido e criptografado com age para AGE_DESTINATARIO.
# POR QUE criptografado: o arquivo sai da VPS (cópia externa); quem pegar o arquivo sem a chave privada não lê nada.
# A chave privada nunca fica na VPS. Retenção: os 7 últimos diários e 4 semanais (os de domingo).
# Rodar uma vez agora: docker compose -f docker-compose.prod.yml run --rm backup agora
set -eu
PASTA=/backups
: "${AGE_DESTINATARIO:?defina AGE_DESTINATARIO com a chave pública do age (age1...)}"
URL="${DATABASE_URL:-}"
if [ -z "$URL" ] && [ -n "${DATABASE_URL_FILE:-}" ]; then URL="$(cat "$DATABASE_URL_FILE")"; fi
: "${URL:?defina DATABASE_URL ou DATABASE_URL_FILE}"

fazer() {
  dia="$(date -u +%Y-%m-%d)"
  tipo=diario
  [ "$(date -u +%u)" = "7" ] && tipo=semanal
  arquivo="$PASTA/cluvino-$tipo-$dia.sql.gz.age"
  pg_dump --no-owner --no-privileges "$URL" | gzip -9 | age -r "$AGE_DESTINATARIO" > "$arquivo.tmp"
  mv "$arquivo.tmp" "$arquivo"
  echo "backup feito: $arquivo ($(wc -c < "$arquivo") bytes)"
  # retenção
  ls -1t "$PASTA"/cluvino-diario-*.sql.gz.age 2>/dev/null | tail -n +8 | xargs -r rm -f
  ls -1t "$PASTA"/cluvino-semanal-*.sql.gz.age 2>/dev/null | tail -n +5 | xargs -r rm -f
}

if [ "${1:-}" = "agora" ]; then fazer; exit 0; fi
while true; do
  fazer || echo "backup falhou" >&2
  sleep 86400
done
