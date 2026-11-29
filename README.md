# Cluvino

Cluvino é um mascote animado que entra no site dos clientes com uma linha de código, fica num canto da tela e reage ao que o visitante faz: compra, carrinho, erro de pagamento, busca sem resultado.

A especificação completa do produto está em [projeto/ESPECIFICACAO.md](projeto/ESPECIFICACAO.md). A entrega foi feita por fases, descritas na seção 15 dela.

| Parte | Endereço | Onde |
| --- | --- | --- |
| Site institucional (Astro) | `cluvino.com` | `apps/site` |
| App do cliente (Vite + React) | `app.cluvino.com` | `apps/app` |
| Documentação (Astro Starlight) | `docs.cluvino.com` | `apps/docs` |
| API (Express + Postgres) | `api.cluvino.com` e `app.cluvino.com/api` | `apps/api` |
| Widget (`cluvino.js`) | `cdn.cluvino.com` | `apps/widget` |
| Plugin de WordPress e WooCommerce | — | `apps/wordpress` |

## Sumário

- [Subir tudo em desenvolvimento](#subir-tudo-em-desenvolvimento)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Testes](#testes)
- [Como o projeto é organizado](#como-o-projeto-é-organizado)
- [Detecção](#detecção)
- [Publicar em produção](#publicar-em-produção)
- [O `/v1/` e as versões fixas do widget](#o-v1-e-as-versões-fixas-do-widget)
- [Backup e restauração](#backup-e-restauração)
- [Segurança](#segurança)
- [Graphify](#graphify)
- [Pendências](#pendências)

## Subir tudo em desenvolvimento

Requisitos: Docker Desktop e Git Bash. Node 24.22.1 ou mais novo só se for rodar algo fora do Docker.

```bash
docker compose up
```

| Endereço | O que é |
| --- | --- |
| https://cluvino.localhost | site institucional |
| https://app.cluvino.localhost | app |
| https://docs.cluvino.localhost | documentação |
| https://api.cluvino.localhost/v1/sites/cluvinoo.json | rota pública do widget |
| https://cdn.cluvino.localhost/v1/cluvino.js | o widget |
| https://email.cluvino.localhost | caixa do Mailpit: os e-mails de desenvolvimento chegam aqui |
| https://loja.cluvino.localhost | lojas de exemplo, só em desenvolvimento |

Salvar um arquivo recarrega o app, o site e a docs, e reconstrói o widget e a API. A busca da docs só existe no build: depois de mudar a documentação, `docker compose restart docs`.

**Portas 80 ou 443 ocupadas** por outro projeto? Mude só as portas do Windows:

```bash
PORTA_HTTP=8080 PORTA_HTTPS=8443 docker compose up
# e abra https://app.cluvino.localhost:8443
```

Nesse caso a recarga automática pelo navegador pode não funcionar, porque ela espera a porta 443.

### Confiar no certificado local

Na primeira subida, o `proxy` (nginx) cria uma autoridade certificadora local, "Cluvino CA local (desenvolvimento)", e o certificado dos domínios `.localhost` assinado por ela. Os dois ficam no volume `certificados` e não mudam entre reinícios; o certificado dos domínios é refeito sozinho perto de vencer. A chave da CA não sai desse volume. Para o navegador confiar nela no Windows (PowerShell, na pasta do projeto):

```powershell
docker compose cp proxy:/certs/ca.crt .cluvino-ca.crt
certutil -user -addstore Root .cluvino-ca.crt
Remove-Item .cluvino-ca.crt
```

Para tirar depois: `certutil -user -delstore Root "Cluvino CA local (desenvolvimento)"`. Se o volume `certificados` for apagado, a CA muda e o passo acima precisa ser repetido.

Feche e abra o navegador. O Firefox usa a lista do Windows com `security.enterprise_roots.enabled` em `true` (`about:config`).

### Domínios `.localhost`

Chrome, Edge e Firefox mandam qualquer `*.localhost` para a sua máquina sozinhos. Se outro programa não resolver, acrescente esta linha ao `C:\Windows\System32\drivers\etc\hosts`, como administrador:

```
127.0.0.1 cluvino.localhost app.cluvino.localhost docs.cluvino.localhost api.cluvino.localhost cdn.cluvino.localhost loja.cluvino.localhost email.cluvino.localhost
```

### Os contêineres

| Serviço | O que faz |
| --- | --- |
| `deps` | instala as dependências com `npm ci` num volume próprio (só quando o lockfile muda), e termina |
| `widget` | build do `cluvino.js` em modo de observação |
| `app` | servidor de desenvolvimento do Vite |
| `site` | servidor de desenvolvimento do Astro |
| `docs` | build da docs (para a busca) e depois o servidor do Starlight |
| `api` | Express com `tsx watch`; roda as migrações ao subir |
| `db` | Postgres 16, sem porta para fora; a API usa um usuário sem superusuário |
| `email` | Mailpit |
| `proxy` | nginx: HTTPS pela CA local, domínios e cabeçalhos de segurança |
| `testes` | Playwright; só sobe com `docker compose run --rm testes` |

Todos rodam sem root, com sistema de arquivos só de leitura, `cap_drop: [ALL]`, `no-new-privileges` e limites de memória e CPU. Só o `proxy` expõe portas. O `scripts/conferir-compose.mjs` confere isso no CI. No Windows, o `node_modules` fica num volume do Docker, e os servidores observam os arquivos por varredura.

Quando o `package-lock.json` muda, o `deps` reinstala tudo; reinicie os serviços Node: `docker compose restart api app widget site docs`.

## Variáveis de ambiente

Veja o [.env.exemplo](.env.exemplo). Em desenvolvimento nada é obrigatório: o compose já traz valores de desenvolvimento. O `.env` nunca entra no git.

| Variável | Para quê |
| --- | --- |
| `URL_SITE`, `URL_APP`, `URL_DOCS`, `URL_API`, `URL_CDN` | endereços de cada parte. Nenhum endereço fica escrito no código |
| `URL_LOJA`, `URL_EMAIL` | loja de exemplo e Mailpit, só em desenvolvimento |
| `PORTA_HTTP`, `PORTA_HTTPS` | portas do Windows, se 80 ou 443 estiverem ocupadas |
| `CLUVINO_SITE_ID` | o site de demonstração usado pelo próprio site institucional (`cluvinoo`) |
| `SENHA_DB_ADMIN`, `SENHA_DB_APP`, `DATABASE_URL` | banco; a API conecta como `cluvino_app`, sem superusuário |
| `SEGREDO_SESSAO`, `CHAVE_2FA` | HMAC das sessões e tokens; cifra dos segredos TOTP. 32 bytes ou mais |
| `SMTP_URL`, `CORREIO_REMETENTE` | envio de e-mail (Mailpit em dev) |
| `HIBP_URL` | serviço de senhas vazadas, consultado por k-anonimato |
| `IA_PROVEDOR`, `IA_CHAVE`, `IA_MODELO` | IA do assistente de detecção: `anthropic`, `openai` ou `nenhum` (padrão) |
| `DETECTOR_HOSTS_PERMITIDOS` | hosts internos que o detector pode visitar; só dev e testes |

Em produção, os segredos entram como arquivos (`NOME_FILE`); veja [Publicar em produção](#publicar-em-produção).

## Testes

```bash
docker compose run --rm testes                 # visual, API e ponta a ponta
docker compose exec widget npm run unitarios   # Vitest: normalizar, regras de detecção e detector
```

Tudo roda dentro do Docker, pelos domínios `.localhost`. O certificado local é aceito com `ignoreHTTPSErrors` do Playwright (escolha registrada aqui, em vez de montar a CA no navegador). Dentro do Docker, o Chromium é apontado para o nginx com `--host-resolver-rules`, porque ele resolve `*.localhost` sozinho para a própria máquina.

| Grupo | O que confere |
| --- | --- |
| visual | as animações batem pixel a pixel com a linha de base gravada antes da troca de nome |
| `api` | contas, e-mail, login e limite de tentativas, cookie `__Host-sessao`, troca e recuperação de senha, 2FA, sessões, atividade, baixar dados e apagar conta; sites e IDOR; configuração maliciosa e SQL injection; rota pública com CORS, ETag, 304 e `visto_em`; CSRF, corpo grande e `Content-Encoding`; assistente de detecção sem IA, `robots.txt` e bloqueio de endereço interno |
| `e2e` | domínios, HTTPS, CSP e cabeçalhos; CDN e versões fixas com SRI; app (conta, montar, salvar, detectar, aprovar, instalar, 390 px); detecção nas lojas de exemplo; site; docs com busca |
| `wordpress` | o plugin: instalar pelo zip, ID inválido recusado, script com o ID, nonce e login |
| `prod` | a CSP aplicada da produção não quebra o site, a docs (com a busca) nem o app; os cabeçalhos de segurança, também nas respostas de erro |
| unidade | `normalizar` (poluição de protótipo, ReDoS, links, regras), SSRF (rebinding, `[::1]`, IP decimal, redirecionamento), `robots.txt`, heurísticas e injeção de prompt com uma IA enganada |

O plugin de WordPress:

```bash
docker compose --profile wordpress up -d --wait mysql wordpress
docker compose --profile wordpress run --rm wpcli
docker compose run --rm -e WORDPRESS_URL=http://wordpress testes npx playwright test -c testes/playwright.config.ts --project wordpress
```

### Teste visual das animações

Cada humor e cada evento nos instantes 0, 300 e 1200 ms, em 1280 e 390 px: 144 capturas da região do widget, comparadas pixel a pixel (`maxDiffPixels: 0`). O teste controla o tempo sem mudar o widget: relógio falso do Playwright parado antes de o script carregar, `performance.now()` e `requestAnimationFrame` derivados do `Date.now()` falso, `Math.random` com semente, linha do tempo de animações do Chromium parada (CDP) e as animações posicionadas pelo relógio falso. **Sem** `reducedMotion: "reduce"`, que desligaria as animações. A imagem do Playwright é fixa por digest.

```bash
sh scripts/teste-visual.sh                      # só o visual
sh scripts/teste-visual.sh --repeat-each 4      # confere que é estável
```

A linha de base foi gravada com o código original do zip (fase 1). Para conferir contra ele:

```bash
unzip testes/visual/mascote-app.zip -d _original
ANTES=$(date -u -d '7 days ago' +%Y-%m-%dT%H:%M:%SZ)
MSYS_NO_PATHCONV=1 docker run --rm -v "$PWD/_original/mascote-app:/w" -w /w \
  node:24.22.1-bookworm-slim@sha256:be8204d4bd327363357f532187b752ff62759c31bedf98e9e18fc08c9cbd605c \
  sh -c "npm install --ignore-scripts --no-audit --before=$ANTES && npm run build"
PASTA_VISUAL=_original/mascote-app/dist PREFIXO=mascote sh scripts/teste-visual.sh
```

**Nunca regrave a linha de base** (`--update-snapshots`) para fazer um teste passar: ela garante que as animações não mudaram.

## Como o projeto é organizado

```
packages/nucleo   o personagem (React; no widget o Preact entra no lugar)
packages/config   a ConfigSite: tipos, padrão, normalizar e regras de detecção
packages/ui       CSS comum: variáveis e classes cv-
apps/widget       gera dist/v1/cluvino.js com esbuild (limite de 35 KB com gzip)
apps/app          app do cliente (Vite + React)
apps/api          servidor (Express, Postgres, migrações em SQL puro)
apps/site         site institucional (Astro)
apps/docs         documentação (Astro Starlight)
apps/wordpress    plugin de WordPress e WooCommerce (PHP)
infra/            nginx (dev e borda de produção), Dockerfiles da API, do Postgres e do backup
assets/favicons   origem dos favicons de cada domínio (npm run favicons copia)
scripts/          checagens do CI, favicons, hashes da CSP, ZAP, hooks do git
testes/           Playwright (api, e2e, visual, prod, wordpress) e o ZAP
testes/loja       lojas de teste da detecção, servidas em loja.cluvino.localhost (só dev e testes)
testes/visual     linha de base das animações e o mascote-app.zip original
projeto/          especificação do produto e relatório de segurança
```

Os pacotes não têm passo de build: exportam TypeScript, e quem usa compila. Importações de mão única: `nucleo` não importa pacotes internos; `config` só importa `nucleo/dados` (sem React, para a API validar com o mesmo `normalizar()`); `widget` importa os dois; app, site e docs importam o que precisam. O componente se chama `Cluvino`, e `Mascote` segue exportado como apelido.

```bash
npm run tipos          # tsc --noEmit em cada workspace
npm run build:widget   # precisa de URL_API e URL_CDN
npm run build -w @cluvino/wordpress   # gera apps/wordpress/dist/cluvino.zip
```

O plugin unslop (revisão de design) está ligado no projeto; cada pessoa roda `claude plugin marketplace add heydamir/unslop` e `claude plugin install unslop@heydamir --scope project`.

## Detecção

Quatro camadas, todas no navegador do visitante, sem mandar nada para lugar nenhum. Não existe IA olhando o site em tempo real.

| Camada | Como funciona | Código |
| --- | --- | --- |
| 1. dataLayer | lê `purchase`, `add_to_cart`… do GA4 e do GTM, envolvendo o `push` sem mudar nada para o Google | `apps/widget/src/deteccao/datalayer.ts` |
| 2. Regras | montadas no app: endereço, clique, elemento que aparece, tempo e rolagem | `apps/widget/src/deteccao/regras.ts` |
| 3. Atributos | `data-cluvino-evento` e `data-cluvino-ao-aparecer` | `apps/widget/src/deteccao/atributos.ts` |
| 4. API | `cluvino("evento", "compra")` | `apps/widget/src/index.ts` |

Cada camada roda isolada: um erro nela não derruba as outras nem o site. Com `#cluvino-teste` no endereço, o painel do modo de teste (`cluvino-teste.js`, à parte) mostra o que foi detectado e por qual camada. "Uma vez por visita" guarda só IDs de regras na `sessionStorage` da aba.

O **assistente de detecção** (aba Detecção, "Detectar automaticamente") visita até 10 páginas públicas do domínio do site, respeitando o `robots.txt`, acha candidatos por heurísticas e, com IA configurada, deixa ela escolher e explicar. A IA recebe só os candidatos, como dado não confiável, e a resposta é filtrada como hostil. Contra SSRF: DNS resolvido uma vez, todos os IPs conferidos, conexão no IP conferido, redirecionamentos checados e só dentro do domínio.

## Publicar em produção

O alvo é **uma VPS** com uma instância de cada serviço (as migrações ao subir e o limite de tentativas em memória dependem disso).

### 1. Preparar a VPS

Veja [Endurecimento da VPS](#endurecimento-da-vps). Depois, com Docker instalado:

```bash
sudo mkdir -p /etc/cluvino/segredos /srv/cluvino/cdn /srv/cluvino/backups
cd /etc/cluvino/segredos
gerar() { openssl rand -base64 48 | tr -d '\n'; }
gerar | sudo tee segredo_sessao >/dev/null
gerar | sudo tee chave_2fa >/dev/null
openssl rand -hex 24 | tr -d '\n' | sudo tee senha_db_admin >/dev/null
openssl rand -hex 24 | tr -d '\n' | sudo tee senha_db_app >/dev/null
printf 'postgres://cluvino_app:%s@db:5432/cluvino' "$(sudo cat senha_db_app)" | sudo tee database_url >/dev/null
printf 'smtps://usuario:senha@smtp.seu-provedor.com:465' | sudo tee smtp_url >/dev/null
printf '' | sudo tee ia_chave >/dev/null          # ou a chave da IA
# a API roda como node (1000), o banco e o backup como postgres (999)
sudo chown 1000 segredo_sessao chave_2fa smtp_url ia_chave
sudo chown 999 senha_db_admin senha_db_app
sudo chmod 400 /etc/cluvino/segredos/*
sudo chmod 444 database_url        # lido pela API (node) e pelo backup (postgres)
```

O `.env` de produção fica fora do repositório, com permissão `600`:

```bash
URL_SITE=https://cluvino.com
URL_APP=https://app.cluvino.com
URL_DOCS=https://docs.cluvino.com
URL_API=https://api.cluvino.com
URL_CDN=https://cdn.cluvino.com
EMAIL_ACME=seguranca@cluvino.com
CDN=cloudflare                 # ou nenhum
AGE_DESTINATARIO=age1...       # chave pública do backup (a privada nunca fica na VPS)
IA_PROVEDOR=nenhum
```

A API se recusa a subir em produção com segredo curto, com valor de exemplo, com `NODE_ENV` diferente de `production` ou com `DETECTOR_HOSTS_PERMITIDOS` preenchida.

### 2. Subir

```bash
git clone https://github.com/gamascarenhas/cluvino.git && cd cluvino
docker compose --env-file /etc/cluvino/.env -f docker-compose.prod.yml up -d --build
```

| Serviço | O que faz |
| --- | --- |
| `web` | nginx com certificados do Let's Encrypt (módulo ACME oficial do nginx, sem certbot; estado no volume `acme`), o app, o site e a docs estáticos, CSP aplicada e HSTS. Único que expõe portas (80 e 443) |
| `api` | um único arquivo gerado pelo esbuild, numa imagem Node sem npm |
| `db` | Postgres 16 numa rede interna sem saída para a internet |
| `backup` | `pg_dump` diário criptografado com age |

### 3. Publicar o widget

O `cluvino.js` de produção só é publicado pelo workflow [publicar-widget.yml](.github/workflows/publicar-widget.yml), a partir da `main`. Ele faz o build, registra o SHA-256 de cada arquivo, gera uma atestação de procedência e envia para `/srv/cluvino/cdn` na VPS por SSH. Configure no GitHub o ambiente `producao` (com aprovação manual), as variáveis `VPS_HOST`, `VPS_USUARIO` (e `PASTA_CDN`, `URL_API`, `URL_CDN` se mudarem) e os segredos `VPS_CHAVE_SSH` e `VPS_KNOWN_HOSTS`. Sem `VPS_HOST`, o workflow só faz o build e guarda os arquivos como artefato.

### 4. CDN contra DDoS na frente

Uma VPS sozinha cai com qualquer ataque volumétrico. Ponha o Cloudflare (plano gratuito serve) na frente de `cluvino.com`, `cdn.cluvino.com` e `api.cluvino.com`, em modo proxy, com SSL "Full (strict)". Com `CDN=cloudflare` no `.env`, o nginx só aceita conexões dos IPs do Cloudflare e lê o IP real do visitante do `CF-Connecting-IP`. A lista de IPs fica em `infra/nginx/comum/cdn-cloudflare.conf`; confira em https://www.cloudflare.com/ips/ a cada poucos meses. A rota pública já sai com `Cache-Control: public, max-age=300`, então o CDN segura os picos de visita.

### Conferir a produção localmente

```bash
# com um .env de teste usando os domínios .localhost e CDN=nenhum, e portas trocadas por um override.
# Com domínios .localhost, o nginx usa um certificado autoassinado em vez do Let's Encrypt.
docker run --rm --label com.docker.compose.project=cluvino-prod --network cluvino-prod_borda -e PROD=1 -e URL_SITE=... (os URL_*) \
  -v "$PWD:/repo" -v cluvino_node_modules:/repo/node_modules:ro -w /repo -u pwuser \
  mcr.microsoft.com/playwright:v1.65.1-noble npx playwright test -c testes/playwright.config.ts --project prod
```

## O `/v1/` e as versões fixas do widget

- `/v1/cluvino.js` sempre aponta para a última versão 1.x, com cache de 5 minutos. Quem instalou com ele recebe correções sozinho, e nada quebra enquanto a versão principal for 1.
- Mudança que quebra compatibilidade vira `/v2/`, e o `/v1/` continua no ar.
- Cada versão publicada fica também em `/v1.2.3/cluvino.js`, que **nunca muda**, com cache de um ano. `/v1/versao.json` traz o hash SRI dela.
- A aba Instalar do app oferece, para quem quiser, o código com a versão fixa e o atributo `integrity`: o navegador recusa o arquivo se ele for alterado no CDN. Em troca, essa instalação não recebe correções sozinha.
- Para publicar uma versão nova, suba a versão em `apps/widget/package.json`. O workflow recusa publicar uma versão já existente com conteúdo diferente.

## Backup e restauração

O serviço `backup` faz um `pg_dump` por dia, comprimido e criptografado com [age](https://age-encryption.org) para `AGE_DESTINATARIO`, em `/srv/cluvino/backups`. Guarda os 7 últimos diários e 4 semanais (os de domingo). A chave privada **nunca fica na VPS**.

```bash
age-keygen -o cluvino-backup.key       # no seu computador; guarde a chave privada num cofre
# a linha "public key: age1..." vai para AGE_DESTINATARIO

# backup na hora
docker compose --env-file /etc/cluvino/.env -f docker-compose.prod.yml run --rm backup agora
```

**Cópia fora da VPS** (é o que salva contra ransomware): copie a pasta para outro lugar todo dia, por exemplo com um cron no seu servidor de backup puxando por SSH:

```bash
rsync -a usuario@vps:/srv/cluvino/backups/ /backups/cluvino/
```

**Teste de restauração**, uma vez por mês, num banco descartável:

```bash
age -d -i cluvino-backup.key cluvino-diario-AAAA-MM-DD.sql.gz.age | gunzip > restauracao.sql
docker run -d --name restauracao -e POSTGRES_PASSWORD=teste postgres:16
docker exec -i restauracao psql -U postgres -c "create database cluvino"
docker exec -i restauracao psql -U postgres -d cluvino < restauracao.sql
docker exec restauracao psql -U postgres -d cluvino -c "select count(*) from usuarios; select count(*) from sites;"
docker rm -f restauracao && rm restauracao.sql
```

Restaurar em produção: pare a API, apague e recrie o volume `banco`, suba o `db`, rode o `psql` acima contra ele como `cluvino_app` e suba a API.

## Segurança

Veja [SECURITY.md](SECURITY.md) para relatar uma falha e [projeto/RELATORIO-SEGURANCA.md](projeto/RELATORIO-SEGURANCA.md) para a revisão final: o que foi checado, corrigido e aceito. As regras completas estão na seção "Segurança" da especificação; o resumo do que foi feito:

- **Cadeia de suprimentos (S1):** `.npmrc` com `ignore-scripts`, `save-exact`, `min-release-age=7` e `engine-strict`; sempre `npm ci`; imagens fixadas por digest; CI com gitleaks, `npm audit`, `npm audit signatures`, Trivy (por digest, não pela `trivy-action`, adulterada em 2026) e ações fixadas por SHA; Dependabot com espera de 7 dias; hook de pre-commit com gitleaks (`sh scripts/instalar-hooks.sh`).
- **Contas (S3):** argon2id (crypto do Node), senhas vazadas recusadas por k-anonimato, e-mail confirmado, 2FA por TOTP, sessões guardadas como HMAC, limite de tentativas por IP e por e-mail.
- **API (S4):** SQL só com parâmetros, IDOR responde 404, `normalizar()` sem poluição de protótipo nem ReDoS, CSRF por `Origin`, erros com código de rastreio, logs sem dado sensível.
- **Detector (S5):** proteções contra SSRF e injeção de prompt; a IA nunca cria link nem script.
- **Widget (S6):** sem `eval`, `innerHTML` e parecidos; CSS por `adoptedStyleSheets`; links só `https:`; versões fixas com SRI.
- **Navegador (S7):** CSP sem `unsafe-inline`/`unsafe-eval` em `script-src` (hashes no site e na docs), `frame-ancestors 'none'`, HSTS, COOP no app.
- **Contêineres (S8):** sem root, só leitura, sem capabilities, com limites; só o nginx expõe portas; segredos por arquivos.
- **Negação de serviço (S9):** CDN na frente, tempos máximos e teto de conexões por IP no nginx e na API, limites por IP, 503 sob sobrecarga, pool do banco com teto.
- **LGPD (S10):** dados mínimos, baixar dados e apagar conta, limpeza diária.

- **Provas (S11):** lint com `eslint-plugin-security` e sem `eval`/`innerHTML`, CodeQL no CI, testes de XSS e de cabeçalhos de produção, e OWASP ZAP baseline (`docker compose --profile zap run --rm zap` em dev; `sh scripts/zap.sh` contra a produção local, que falha com cabeçalho faltando).

Antes de adicionar um pacote: `npm view <pacote>` (existe? repositório conhecido? mantenedores estáveis?) e `npm view <pacote> time` (mais de 7 dias?). O motivo de cada dependência nova vai numa linha da mensagem do commit.

### Endurecimento da VPS

```bash
# usuário próprio com chave SSH; depois, em /etc/ssh/sshd_config:
#   PermitRootLogin no
#   PasswordAuthentication no
#   KbdInteractiveAuthentication no
sudo systemctl reload ssh

# firewall: só SSH, HTTP e HTTPS
sudo ufw default deny incoming && sudo ufw default allow outgoing
sudo ufw allow 22/tcp && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp
sudo ufw enable

# atualizações de segurança automáticas
sudo apt install -y unattended-upgrades && sudo dpkg-reconfigure -plow unattended-upgrades

# fail2ban no SSH
sudo apt install -y fail2ban && sudo systemctl enable --now fail2ban
```

Atenção: o Docker publica portas por cima do `ufw`. Por isso, no compose de produção, só o `web` tem `ports:`, e o banco fica numa rede `internal`.

### Trocar um segredo vazado

O repositório é público: um segredo commitado está vazado. **Troque primeiro**; apagar o commit não basta.

| Segredo | Como trocar | Efeito |
| --- | --- | --- |
| `SEGREDO_SESSAO` | novo valor no arquivo, `docker compose ... up -d api` | todas as sessões e links de e-mail param de valer |
| `CHAVE_2FA` | antes de trocar, peça para os usuários desligarem e religarem o 2FA, ou desligue o 2FA de todos no banco | os segredos TOTP cifrados com a chave antiga deixam de abrir |
| senha do banco | `alter role cluvino_app password '...'` no `db`, depois `database_url` e `senha_db_app` | — |
| `IA_CHAVE`, SMTP | gere outra no provedor, revogue a antiga | — |
| chave SSH do deploy | gere outra, troque em `authorized_keys` e no segredo do GitHub | — |

### Atualizar Node, Postgres e nginx quando sair correção

O Dependabot propõe as imagens novas (com espera de 7 dias). Para uma correção urgente:

1. Pegue o digest novo: `docker pull node:24.x.y-trixie-slim && docker inspect --format '{{index .RepoDigests 0}}' node:24.x.y-trixie-slim`.
2. Troque a versão e o digest em `infra/node/Dockerfile`, `infra/api/Dockerfile`, `infra/nginx/Dockerfile` (estágio de build), no CI (`node-version`) e, se for o caso, em `engines`.
3. Postgres: só a versão menor (16.x); troque em `infra/postgres/Dockerfile` e `infra/backup/Dockerfile`. Faça um backup antes.
4. nginx: em `infra/nginx/Dockerfile`, troque `nginx=` e `nginx-module-acme=` juntos (a versão do módulo começa com a do nginx; veja com `apk list nginx nginx-module-acme` depois de adicionar o repositório da nginx.org) e, se for o caso, a versão e o digest do Alpine.
5. CI verde (inclui o Trivy), depois `docker compose -f docker-compose.prod.yml up -d --build` na VPS.

### Num incidente

1. **Conter:** se houver invasão de contas, troque o `SEGREDO_SESSAO` (derruba todas as sessões). Se o servidor estiver comprometido, tire do ar (`docker compose ... down`) e preserve os logs.
2. **Trocar segredos:** todos os da tabela acima que possam ter vazado.
3. **Widget:** se o `cluvino.js` foi adulterado, republique pelo workflow a partir de um commit confiável e confira os SHA-256 do `SHA256SUMS`. Quem usa a versão fixa com `integrity` já estava protegido.
4. **Avisar clientes:** por e-mail, dizendo o que aconteceu, o que foi afetado e o que eles devem fazer (trocar senha, por exemplo).
5. **ANPD:** se houve vazamento de dados pessoais com risco ou dano relevante aos titulares, comunique a ANPD e os titulares em prazo razoável (a regra da ANPD fala em 3 dias úteis), conforme a LGPD.
6. **Depois:** registre a causa, o que foi corrigido e o que muda para não repetir.

## Graphify

O Graphify gera um grafo do código para consultas rápidas (o que depende de quê, onde algo está).

```bash
uv tool install graphifyy      # instalar na máquina (uma vez); ou: pipx install graphifyy
graphify claude install        # seção no CLAUDE.md e hook do Claude Code (já versionados)
graphify hook install          # hooks de git que atualizam o grafo a cada commit (por máquina)

graphify query "como o widget lê a configuração?"
graphify path "normalizar()" "Widget"
graphify explain "ConfigSite"
graphify update .              # atualiza o grafo depois de mudar código
```

No Claude Code, `/graphify .` refaz o grafo inteiro. O `graphify-out/` fica fora do git, e o `.graphifyignore` deixa as capturas da linha de base de fora.

## Pendências

- **E-mail de produção:** escolher o provedor SMTP e configurar SPF, DKIM e DMARC do domínio.
- **Cobrança dos planos:** a página de Preços é só exemplo.
- **Apps de Shopify e Nuvemshop:** a estrutura prevista é um app por plataforma em `apps/shopify` e `apps/nuvemshop`, cada um com: instalação OAuth da loja; um campo para o ID do site; a inserção do `cluvino.js` pelo mecanismo oficial (Theme App Extension na Shopify, Script API na Nuvemshop); e os eventos de compra e carrinho pela `dataLayer`, como o plugin de WordPress faz, sem dado do comprador.
- **Passkeys:** login sem senha, como alternativa ao TOTP.
- **WooCommerce no teste automático:** o teste do plugin confere o script e a tela de ajustes; a compra e o carrinho do WooCommerce foram conferidos só na leitura do código, porque o teste precisaria baixar o WooCommerce.
