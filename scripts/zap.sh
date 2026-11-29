#!/usr/bin/env sh
# Varredura dinâmica (OWASP ZAP baseline, S11) contra o compose de produção rodando localmente
# (projeto cluvino-prod, domínios .localhost; veja o README, "Conferir a produção localmente").
# Só leitura passiva: não ataca o alvo. Falha se alguma regra FAIL de testes/zap/regras.conf aparecer.
# Relatórios em testes/zap/relatorio-<host>.html.
set -eu
cd "$(dirname "$0")/.."
ZAP=ghcr.io/zaproxy/zaproxy:2.17.0@sha256:9624669db72f54d86c4b46a7064518bd9bf79d8c61a4c31befa9923489f328af
REDE=cluvino-prod_borda
IP=$(docker inspect -f "{{(index .NetworkSettings.Networks \"$REDE\").IPAddress}}" cluvino-prod-web-1)
HOSTS=""
for h in cluvino app.cluvino docs.cluvino api.cluvino cdn.cluvino; do HOSTS="$HOSTS --add-host $h.localhost:$IP"; done
falhou=0
for alvo in cluvino app.cluvino docs.cluvino api.cluvino; do
  echo "== https://$alvo.localhost"
  # shellcheck disable=SC2086
  docker run --rm --label com.docker.compose.project=cluvino-prod --network "$REDE" $HOSTS --cap-drop ALL --security-opt no-new-privileges \
    -v "$PWD/testes/zap:/zap/wrk" "$ZAP" \
    zap-baseline.py -t "https://$alvo.localhost" -c regras.conf -r "relatorio-$alvo.html" -I || falhou=1
done
exit $falhou
