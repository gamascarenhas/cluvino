# Caddy sem root (S8), compilado com dependências corrigidas.
# POR QUE: o Caddy 2.11.9 oficial traz golang.org/x/net v0.60.0 (CVE-2026-78661, alta) e ainda não saiu
# versão com a correção. Compila a mesma versão trocando só esse módulo; o Go confere cada módulo no
# banco de somas (sum.golang.org). Quando sair um Caddy com x/net >= v0.62.0, volte para a imagem oficial.
FROM caddy:2.11.9-builder-alpine@sha256:86e132d1d6db8850352b2dbc15f82a4cb25363ac305ee41e11405873e5931f37 AS construcao
RUN xcaddy build v2.11.9 --replace golang.org/x/net=golang.org/x/net@v0.62.0

FROM caddy:2.11.9-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0
# O COPY mantém a capability de arquivo do binário, que falha com cap_drop: [ALL]. A cópia por cp tira a
# capability; a porta baixa é liberada pelo sysctl net.ipv4.ip_unprivileged_port_start do compose.
COPY --from=construcao /usr/bin/caddy /usr/bin/caddy
RUN cp /usr/bin/caddy /tmp/caddy && mv /tmp/caddy /usr/bin/caddy \
 && apk upgrade --no-cache \
 && addgroup -S -g 10001 caddy && adduser -S -D -H -u 10001 -G caddy caddy \
 && chown -R caddy:caddy /data /config
USER caddy
