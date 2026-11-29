# API de produção: um único arquivo gerado pelo esbuild, numa imagem Node enxuta, sem npm e sem root (S8).
# Build: docker compose -f docker-compose.prod.yml build api

FROM node:24.22.2-trixie-slim@sha256:0820eaa85e07d0490446dd01d14707e17e6108a36988cf374899cd057eb3812d AS construcao
ENV npm_config_update_notifier=false
WORKDIR /repo
COPY . .
# POR QUE: só o lockfile, sem scripts de instalação (S1)
RUN npm ci --no-audit --ignore-scripts
RUN npx esbuild apps/api/src/index.ts --bundle --platform=node --target=node24 --format=esm \
      --external:pg-native --legal-comments=none --outfile=/saida/api.mjs \
      --banner:js="import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" \
 && cp -r apps/api/migracoes /saida/migracoes

FROM node:24.22.2-trixie-slim@sha256:0820eaa85e07d0490446dd01d14707e17e6108a36988cf374899cd057eb3812d
# POR QUE: correções de segurança do Debian; e sem npm, yarn e corepack, que a API não usa em produção
# (menos código, menos falhas conhecidas na imagem).
RUN apt-get update && apt-get upgrade -y --no-install-recommends && rm -rf /var/lib/apt/lists/* \
 && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn-* /usr/local/bin/yarn /usr/local/bin/yarnpkg
COPY --from=construcao /saida /app
ENV NODE_ENV=production PASTA_MIGRACOES=/app/migracoes
USER node
WORKDIR /app
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --retries=6 CMD ["node", "-e", "fetch('http://127.0.0.1:3000/saude').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "api.mjs"]
