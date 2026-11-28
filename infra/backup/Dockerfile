# Backup diário do Postgres, criptografado com age (S8). Mesma base do banco, para o pg_dump ser da mesma versão.
FROM postgres:16.16-trixie@sha256:ce81150802644ddfac1db4da9e63be6f2a3818aa6ee98a7a28838aeea65dc37a
RUN apt-get update && apt-get upgrade -y --no-install-recommends && apt-get install -y --no-install-recommends age \
 && rm -rf /var/lib/apt/lists/* /usr/local/bin/gosu /etc/ssl/private/ssl-cert-snakeoil.key /etc/ssl/certs/ssl-cert-snakeoil.pem
COPY --chmod=755 backup.sh /usr/local/bin/backup.sh
USER postgres
ENTRYPOINT ["/usr/local/bin/backup.sh"]
