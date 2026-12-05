# Imagem de desenvolvimento dos serviços Node (app, widget e instalação das dependências).
# POR QUE: imagem base fixada por versão e digest; ninguém troca o Node por baixo (S1).
FROM node:26.13.1-trixie-slim@sha256:abe7e5a82b61a8ef67b315b85497c9e65173387ccf2f4a029248184b8e020be5
# POR QUE: a imagem fixada envelhece. Aplica as correções de segurança do Debian (assinadas por ele) e troca
# o npm embutido, que traz undici e brace-expansion com falhas altas, por uma versão corrigida e fixa.
RUN apt-get update && apt-get upgrade -y --no-install-recommends && rm -rf /var/lib/apt/lists/* \
 && npm install -g --ignore-scripts --no-audit --no-fund npm@11.21.3 && npm cache clean --force
# O volume do node_modules herda este dono na primeira montagem, e os contêineres rodam como "node", nunca como root (S8).
RUN mkdir -p /repo/node_modules && chown -R node:node /repo
# o sistema de arquivos é só de leitura; o cache do npm vai para o tmpfs
ENV npm_config_update_notifier=false npm_config_cache=/tmp/npm
USER node
WORKDIR /repo
