#!/bin/sh
# Monta a configuração do nginx a partir do ambiente (URL_*) e cuida dos certificados, em dev e em produção.
#   CERTIFICADOS=local        dev: uma CA local própria no volume /certs, criada uma vez e reaproveitada.
#                             A API e o navegador confiam nela (veja o README, "Confiar no certificado local").
#   CERTIFICADOS=letsencrypt  produção: o módulo ACME oficial do nginx pede e renova os certificados sozinho.
#                             Com domínios .localhost (teste local da produção), usa um certificado autoassinado.
#   CDN=nenhum|cloudflare     com cloudflare, só aceita conexões do Cloudflare (S9).
set -eu
CONF=/tmp/nginx
COMUM=/etc/nginx/cluvino
mkdir -p "$CONF"

# host de cada URL_* (https://app.cluvino.com -> app.cluvino.com)
todos=""
for n in SITE APP DOCS API CDN LOJA EMAIL; do
	u=$(printenv "URL_$n" || true)
	[ -n "$u" ] || continue
	# POR QUE: o valor vai para dentro da configuração; nada de ; { } espaço ou aspas
	case "$u" in
		https://*) ;;
		*) echo "URL_$n precisa começar com https://" >&2; exit 1 ;;
	esac
	case "$u" in
		*[!A-Za-z0-9.:/-]*) echo "URL_$n tem caractere inválido" >&2; exit 1 ;;
	esac
	h=$(printf '%s' "$u" | sed -E 's#^https://##; s#[:/].*$##')
	export "HOST_$n=$h"
	todos="$todos $h"
done
: "${HOST_SITE:?defina URL_SITE}" "${HOST_APP:?defina URL_APP}" "${HOST_DOCS:?defina URL_DOCS}"
: "${HOST_API:?defina URL_API}" "${HOST_CDN:?defina URL_CDN}"
todos=${todos# }

# hashes dos scripts inline do site e da docs (só existem no build de produção)
hashes() { if [ -s "$1" ]; then tr -s ' \n' ' ' < "$1"; fi; }
CSP_SITE=$(hashes /srv/site/_csp-scripts.txt)
CSP_DOCS=$(hashes /srv/docs/_csp-scripts.txt)
export CSP_SITE CSP_DOCS

modo=${CERTIFICADOS:-local}
if [ "$modo" = letsencrypt ]; then
	case "$HOST_SITE" in *.localhost | localhost) modo=autoassinado ;; esac
fi

case "$modo" in
local)
	d=/certs
	if [ ! -s "$d/ca.crt" ] || [ ! -s "$d/ca.key" ]; then
		echo "criando a CA local em $d/ca.crt"
		openssl req -x509 -new -nodes -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -sha256 -days 3650 \
			-subj "/CN=Cluvino CA local (desenvolvimento)" \
			-addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign" \
			-keyout "$d/ca.key" -out "$d/ca.crt" 2>/dev/null
		rm -f "$d/local.crt"
	fi
	# certificado dos domínios: refeito se faltar, se a lista de domínios mudar ou se vencer em 30 dias
	if [ ! -s "$d/local.crt" ] || [ "$(cat "$d/hosts" 2>/dev/null)" != "$todos" ] \
		|| ! openssl x509 -checkend 2592000 -noout -in "$d/local.crt" > /dev/null; then
		san=$(for h in $todos; do printf 'DNS:%s,' "$h"; done)
		printf 'subjectAltName=%s\nbasicConstraints=CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\n' "${san%,}" > /tmp/ext
		openssl req -new -nodes -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -subj "/CN=$HOST_SITE" \
			-keyout "$d/local.key" -out /tmp/local.csr 2>/dev/null
		openssl x509 -req -sha256 -days 397 -in /tmp/local.csr -CA "$d/ca.crt" -CAkey "$d/ca.key" \
			-set_serial "0x$(openssl rand -hex 16)" -extfile /tmp/ext -out "$d/local.crt" 2>/dev/null
		printf '%s' "$todos" > "$d/hosts"
	fi
	chmod 600 "$d/ca.key" "$d/local.key"
	chmod 644 "$d/ca.crt" "$d/local.crt"
	printf 'ssl_certificate %s/local.crt;\nssl_certificate_key %s/local.key;\n' "$d" "$d" > "$CONF/tls-servidor.inc"
	: > "$CONF/hsts.inc"
	CABECALHO_CSP=${CABECALHO_CSP:-Content-Security-Policy-Report-Only}
	;;
autoassinado)
	echo "domínios .localhost: certificado autoassinado, sem Let's Encrypt"
	san=$(for h in $todos; do printf 'DNS:%s,' "$h"; done)
	openssl req -x509 -new -nodes -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -sha256 -days 30 \
		-subj "/CN=$HOST_SITE" -addext "subjectAltName=${san%,}" \
		-keyout /tmp/autoassinado.key -out /tmp/autoassinado.crt 2>/dev/null
	printf 'ssl_certificate /tmp/autoassinado.crt;\nssl_certificate_key /tmp/autoassinado.key;\n' > "$CONF/tls-servidor.inc"
	;;
letsencrypt)
	: "${EMAIL_ACME:?defina EMAIL_ACME}"
	case "$EMAIL_ACME" in *[!A-Za-z0-9.@+_-]*) echo "EMAIL_ACME inválido" >&2; exit 1 ;; esac
	# POR QUE: o estado (conta, certificados e chaves) fica num volume, para não pedir certificado novo a cada
	# reinício e não bater no limite do Let's Encrypt. ACME_URI aponta para o ambiente de teste, se precisar.
	cat > "$CONF/05-acme.conf" <<-FIM
		acme_issuer letsencrypt {
			uri ${ACME_URI:-https://acme-v02.api.letsencrypt.org/directory};
			contact mailto:$EMAIL_ACME;
			state_path /var/lib/nginx-acme;
			accept_terms_of_service;
		}
		acme_shared_zone zone=ngx_acme_shared:1M;
	FIM
	# cada server pede o certificado do próprio server_name
	printf 'acme_certificate letsencrypt;\nssl_certificate $acme_certificate;\nssl_certificate_key $acme_certificate_key;\nssl_certificate_cache max=10;\n' > "$CONF/tls-servidor.inc"
	;;
*)
	echo "CERTIFICADOS precisa ser local ou letsencrypt" >&2
	exit 1
	;;
esac

if [ "$modo" != local ]; then
	echo 'add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;' > "$CONF/hsts.inc"
	CABECALHO_CSP=${CABECALHO_CSP:-Content-Security-Policy}
fi
export CABECALHO_CSP

case "${CDN:-nenhum}" in
	nenhum | cloudflare) cp "$COMUM/cdn-${CDN:-nenhum}.conf" "$CONF/00-cdn.conf" ;;
	*) echo "CDN precisa ser nenhum ou cloudflare" >&2; exit 1 ;;
esac

# só as variáveis do Cluvino são trocadas; as do nginx ($host, $uri...) ficam como estão
vars=$(env | sed -nE 's/^((URL|HOST|CSP|CABECALHO)_[A-Z_]*)=.*/${\1}/p' | tr '\n' ' ')
cat "$COMUM/comum.conf.template" "$COMUM/sites.conf.template" | envsubst "$vars" > "$CONF/10-sites.conf"

nginx -e stderr -t -q
exec nginx -e stderr -g 'daemon off;'
