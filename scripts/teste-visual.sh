#!/bin/sh
# Roda o teste visual das animações dentro da imagem do Playwright (mesma versão sempre:
# imagem ou fonte diferente muda pixels). Argumentos extras vão para o "playwright test".
#   scripts/teste-visual.sh                       compara com testes/visual/base/
#   scripts/teste-visual.sh --update-snapshots    regrava a linha de base (só com motivo!)
# Variáveis: PASTA_VISUAL (padrão _original/mascote-app/dist) e PREFIXO (padrão mascote).
set -e
IMAGEM="mcr.microsoft.com/playwright:v1.65.1-noble@sha256:1507cbfc550a63a6b7396791ca4f00df17beb56342d2447b3f106c306f525579"
RAIZ="$(git rev-parse --show-toplevel)"
MSYS_NO_PATHCONV=1 docker run --rm --ipc=host \
  -e npm_config_update_notifier=false -e PASTA_VISUAL -e PREFIXO \
  -v "$RAIZ:/repo" -v cluvino_testes_nm:/repo/node_modules -w /repo \
  "$IMAGEM" sh -c 'npm ci --no-audit && npx playwright test -c testes/playwright.config.ts "$@"' -- "$@"
