# syntax=docker/dockerfile:1
# nginx do Cluvino: dev (alvo "dev") e borda de produção (alvo "producao"), sem root (S8).
# Build: docker compose build proxy  |  docker compose -f docker-compose.prod.yml build web
# Contexto: a raiz do repositório.

# nginx e o módulo ACME oficial vêm do repositório da nginx.org, num Alpine fixado por digest.
# POR QUE nginx.org e não o pacote do Alpine: o módulo ACME (Let's Encrypt sem certbot) só existe lá, e a
# versão do módulo precisa ser a mesma do nginx. Versões fixadas; o apk confere a assinatura de cada pacote.
FROM alpine:3.24.4@sha256:f59abe656b692d901e184be3445e084786602108599d2a51d229c0f5a48c71bf AS base
# chave de assinatura da nginx.org, conferida pelo SHA-256
ADD --checksum=sha256:ff7cf138acc09f2a5029300ab713fe6a1440605fca72e2bab76a4da9206fec87 \
    https://nginx.org/keys/nginx_signing.rsa.pub /etc/apk/keys/nginx_signing.rsa.pub
RUN chmod 644 /etc/apk/keys/nginx_signing.rsa.pub \
 && echo "https://nginx.org/packages/alpine/v3.24/main" >> /etc/apk/repositories \
 && apk upgrade --no-cache \
 && apk add --no-cache nginx=1.30.8-r1 nginx-module-acme=1.30.8.0.4.2-r1 openssl gettext-envsubst \
 && rm -f /etc/nginx/conf.d/default.conf \
 && mkdir -p /certs /var/lib/nginx-acme \
 && chown nginx:nginx /certs /var/lib/nginx-acme
COPY infra/nginx/nginx.conf /etc/nginx/nginx.conf
COPY infra/nginx/comum/ infra/nginx/comum.conf.template /etc/nginx/cluvino/
COPY --chmod=755 infra/nginx/entrada.sh /usr/local/bin/entrada.sh
USER nginx
ENTRYPOINT ["/usr/local/bin/entrada.sh"]

FROM base AS dev
COPY infra/nginx/dev.conf.template /etc/nginx/cluvino/sites.conf.template

# Produção: o app, o site e a docs compilados como arquivos estáticos (S7). O cluvino.js não vai na imagem:
# fica numa pasta do servidor que só o workflow de publicação do CI atualiza, para as versões fixas (/v1.2.3/)
# nunca sumirem entre deploys.
FROM node:24.22.2-trixie-slim@sha256:0820eaa85e07d0490446dd01d14707e17e6108a36988cf374899cd057eb3812d AS construcao
ARG URL_SITE
ARG URL_APP
ARG URL_DOCS
ARG URL_API
ARG URL_CDN
ARG CLUVINO_SITE_ID=cluvinoo
ENV npm_config_update_notifier=false ASTRO_TELEMETRY_DISABLED=1 \
    URL_SITE=${URL_SITE} URL_APP=${URL_APP} URL_DOCS=${URL_DOCS} URL_API=${URL_API} URL_CDN=${URL_CDN} CLUVINO_SITE_ID=${CLUVINO_SITE_ID}
WORKDIR /repo
COPY . .
RUN npm ci --no-audit --ignore-scripts
RUN npm run build -w @cluvino/app && npm run build -w @cluvino/site && npm run build -w @cluvino/docs

FROM base AS producao
COPY infra/nginx/producao.conf.template /etc/nginx/cluvino/sites.conf.template
COPY --from=construcao /repo/apps/app/dist /srv/app
COPY --from=construcao /repo/apps/site/dist /srv/site
COPY --from=construcao /repo/apps/docs/dist /srv/docs
# favicons da API e do CDN (o build do app, do site e da docs roda o npm run favicons)
COPY --from=construcao /repo/infra/favicons /srv/favicons
# página 404 da API e do CDN (o build do site roda o npm run paginas-erro)
COPY --from=construcao /repo/infra/paginas /srv/paginas
