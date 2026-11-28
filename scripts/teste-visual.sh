#!/bin/sh
# Roda só o teste visual das animações, no serviço "testes" do compose (mesma imagem do Playwright
# da linha de base: imagem ou fonte diferente muda pixels). Argumentos extras vão para o "playwright test".
#   sh scripts/teste-visual.sh                       compara o apps/widget/dist com testes/visual/base/
#   sh scripts/teste-visual.sh --repeat-each 4       confere que é estável
# Contra o build do zip original: PASTA_VISUAL=_original/mascote-app/dist PREFIXO=mascote sh scripts/teste-visual.sh
# Regravar a linha de base (--update-snapshots) só com motivo: ela protege as animações.
set -e
cd "$(git rev-parse --show-toplevel)"
exec docker compose run --rm -e PASTA_VISUAL -e PREFIXO testes \
  npx playwright test -c testes/playwright.config.ts --project computador --project celular "$@"
