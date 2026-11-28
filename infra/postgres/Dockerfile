# Postgres 16 na última versão menor, com as correções de segurança do Debian.
# Sem a extensão pgcrypto (S2): gen_random_uuid() já vem no Postgres.
FROM postgres:16.16-trixie@sha256:ce81150802644ddfac1db4da9e63be6f2a3818aa6ee98a7a28838aeea65dc37a
# POR QUE: o gosu só serve para largar o root, e este contêiner já roda como postgres. Ele vem compilado
# com um Go antigo (CVEs altas e uma crítica); sem uso, sai da imagem. A chave "snakeoil" do Debian também
# sai: o banco não usa TLS dentro da rede interna, e chave privada não fica largada na imagem.
RUN apt-get update && apt-get upgrade -y --no-install-recommends && rm -rf /var/lib/apt/lists/* \
 && rm /usr/local/bin/gosu \
 && rm -f /etc/ssl/private/ssl-cert-snakeoil.key /etc/ssl/certs/ssl-cert-snakeoil.pem
COPY --chmod=755 init/ /docker-entrypoint-initdb.d/
USER postgres
