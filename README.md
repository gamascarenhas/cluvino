# Cluvino

Cluvino é um mascote animado que entra no site dos clientes com uma linha de código, fica num canto da tela e reage ao que o visitante faz: compra, carrinho, erro de pagamento, busca sem resultado.

A especificação completa do produto está em [ESPECIFICACAO.md](ESPECIFICACAO.md). A entrega é feita por fases, descritas na seção 15 dela.

## Estado atual: fase 8

| Pronto | Onde |
| --- | --- |
| O personagem (núcleo), com o nome Cluvino | `packages/nucleo` |
| A `ConfigSite` e o `normalizar()` | `packages/config` |
| Identidade comum (cores e classes `cv-`) | `packages/ui` |
| O widget, que gera `dist/v1/cluvino.js` e mostra o tamanho com gzip | `apps/widget` |
| O app do cliente: conta, meus sites, aparência e instalar | `apps/app` |
| Site institucional (Astro): início com demonstração, preços, termos e privacidade, sitemap e security.txt | `apps/site` |
| Documentação (Astro Starlight): começando, plataformas, detecção, eventos e regras, comandos, personalização com o Cluvino animado, desenvolvedores, privacidade e perguntas; busca e modo escuro | `apps/docs` |
| Lojas de exemplo, uma por camada de detecção | `exemplos/` |
| Docker, Caddy, domínios `.localhost` e cabeçalhos de segurança | `docker-compose.yml`, `infra/` |
| API (Express) e banco (Postgres 16): contas, sessões, 2FA, sites, rota pública | `apps/api` |
| Testes visuais, de API e de ponta a ponta | `testes/` |

O app tem conta (criar, entrar com 2FA, recuperar senha, sessões, atividade, baixar dados, apagar), meus sites, aparência (o configurador, com rascunho e aviso de mudança não salva) e instalar. O widget detecta sozinho o que acontece no site (dataLayer, regras do app, atributos `data-cluvino-*` e `cluvino()`), com modo de teste em `#cluvino-teste`; a aba Detecção do app monta as regras.

## Requisitos

- Docker Desktop
- Git Bash (no Windows)
- Node 24.22.1 ou mais novo, só se for rodar algo fora do Docker

## Subir tudo

```bash
docker compose up
```

| Endereço | O que é |
| --- | --- |
| https://cluvino.localhost | site institucional |
| https://app.cluvino.localhost | app, com o configurador |
| https://docs.cluvino.localhost | documentação |
| https://api.cluvino.localhost/v1/sites/cluvinoo.json | rota pública do widget |
| https://email.cluvino.localhost | caixa do Mailpit: os e-mails de desenvolvimento chegam aqui |
| https://cdn.cluvino.localhost/v1/cluvino.js | o widget |
| https://loja.cluvino.localhost | loja de exemplo, só em desenvolvimento |

Salvar um arquivo recarrega o app e reconstrói o widget sozinho.

**Se as portas 80 ou 443 já estiverem em uso** por outro projeto, mude só as portas do Windows:

```bash
PORTA_HTTP=8080 PORTA_HTTPS=8443 docker compose up
# e abra https://app.cluvino.localhost:8443
```

Nesse caso a recarga automática do app pelo navegador pode não funcionar, porque ela espera a porta 443.

### Confiar no certificado local

O Caddy cria uma autoridade certificadora local, guardada no volume `caddy_data`, que não muda entre reinícios. Para o navegador confiar nela no Windows:

```bash
docker compose cp proxy:/data/caddy/pki/authorities/local/root.crt ./caddy-raiz.crt
certutil.exe -user -addstore Root caddy-raiz.crt
rm caddy-raiz.crt
```

Feche e abra o navegador. O Firefox usa a lista do Windows se `security.enterprise_roots.enabled` estiver como `true` em `about:config`.

### Domínios `.localhost`

O Chrome, o Edge e o Firefox mandam qualquer `*.localhost` para a sua máquina sozinhos. Se algum outro programa não resolver, acrescente esta linha ao `C:\Windows\System32\drivers\etc\hosts`, como administrador:

```
127.0.0.1 cluvino.localhost app.cluvino.localhost docs.cluvino.localhost api.cluvino.localhost cdn.cluvino.localhost loja.cluvino.localhost
```

### Como os contêineres rodam

| Serviço | O que faz |
| --- | --- |
| `deps` | instala as dependências com `npm ci` num volume próprio, e termina |
| `widget` | build do `cluvino.js` em modo de observação |
| `app` | servidor de desenvolvimento do Vite |
| `site` | servidor de desenvolvimento do Astro |
| `docs` | build da docs (para a busca) e depois o servidor de desenvolvimento do Starlight |
| `api` | Express com `tsx watch`; roda as migrações ao subir |
| `db` | Postgres 16, sem porta para fora; a API usa um usuário sem superpoder |
| `email` | Mailpit |
| `proxy` | Caddy: HTTPS local, domínios e cabeçalhos de segurança |
| `testes` | Playwright; só sobe com `docker compose run --rm testes` |

Todos rodam sem root, com sistema de arquivos só de leitura, `cap_drop: [ALL]`, `no-new-privileges` e limites de memória e CPU. Só o `proxy` expõe portas. O `scripts/conferir-compose.mjs` confere isso no CI.

No Windows, o `node_modules` fica num volume do Docker, e não na pasta do projeto. O Vite observa os arquivos por varredura, porque a observação nativa falha em pastas montadas.

## Variáveis de ambiente

Veja o [.env.exemplo](.env.exemplo). Em desenvolvimento nada é obrigatório: o compose já traz os endereços `.localhost`. Para mudar algum, copie para `.env`. O `.env` nunca entra no git.

| Variável | Para quê |
| --- | --- |
| `URL_SITE`, `URL_APP`, `URL_DOCS`, `URL_API`, `URL_CDN` | endereços de cada parte. Nenhum endereço fica escrito no código |
| `URL_LOJA` | a loja de exemplo, só em desenvolvimento |
| `PORTA_HTTP`, `PORTA_HTTPS` | portas do Windows, se 80 ou 443 estiverem ocupadas |
| `CABECALHO_CSP` | `Content-Security-Policy` em produção. Em desenvolvimento vale o `Content-Security-Policy-Report-Only`, porque o Vite injeta scripts para recarregar a página |

| `SENHA_DB_ADMIN`, `SENHA_DB_APP`, `DATABASE_URL` | banco; a API conecta como `cluvino_app`, sem superusuário |
| `SEGREDO_SESSAO`, `CHAVE_2FA` | HMAC das sessões e tokens; cifra dos segredos TOTP. 32 bytes ou mais. Em produção a API não sobe com segredo curto ou de exemplo |
| `SMTP_URL`, `CORREIO_REMETENTE` | envio de e-mail (Mailpit em dev) |
| `HIBP_URL` | serviço de senhas vazadas, consultado por k-anonimato |

| `IA_PROVEDOR`, `IA_CHAVE`, `IA_MODELO` | IA do assistente de detecção: `anthropic`, `openai` ou `nenhum` (padrão). Sem IA, as heurísticas já funcionam |
| `DETECTOR_HOSTS_PERMITIDOS` | hosts internos que o detector pode visitar; só dev e testes. Vazia em produção |

## Testes

```bash
docker compose run --rm testes
```

Roda tudo dentro do Docker, pelos domínios `.localhost`. O certificado local é aceito com `ignoreHTTPSErrors` do Playwright, e não montando a autoridade certificadora no navegador. Dentro do Docker, o Chromium é apontado para o Caddy com `--host-resolver-rules`, porque ele resolve `*.localhost` sozinho para a própria máquina.

| Grupo | O que confere |
| --- | --- |
| visual (`computador`, `celular`) | as animações batem pixel a pixel com a linha de base gravada antes da troca de nome |
| `api` | conta, confirmação de e-mail, login, limite de tentativas por IP e por e-mail, cookie `__Host-sessao`, troca e recuperação de senha (link com `URL_APP` mesmo com `Host` falso), 2FA com códigos de recuperação, sessões ativas, atividade, baixar dados e apagar conta; sites com IDOR, configuração maliciosa e SQL injection; rota pública com CORS, ETag, 304 e `visto_em`; CSRF, corpo acima de 64 KB e `Content-Encoding` recusados |
| `e2e` (app) | criar conta, confirmar, entrar, montar, salvar e ver na lista; rascunho que sobrevive a recarregar; instalar com o ID; duplicar e apagar; em 390 px nada rola para o lado e nenhuma fileira quebra |
| `e2e` (detecção) | `purchase` e `add_to_cart` na dataLayer, de antes e de depois do widget, e o push original intacto para o Google; busca sem resultados; regras de endereço, clique por texto e por seletor, elemento que aparece, tempo e rolagem; limites por página, por visita e sempre; atributos `data-cluvino-*`; modo de teste com a camada certa; erro proposital numa camada sem afetar as outras nem o site; loja pelo ID comemorando uma compra só pelo dataLayer e a tela Instalar mostrando instalado; tela de regras no app |
| `e2e` (site) | demonstração que reage, widget de demonstração no canto, título, descrição, Open Graph e canônico em cada página, security.txt e 390 px |
| `e2e` (docs) | busca, páginas com título, Cluvino animado ao lado do texto, botão de copiar e 390 px, contra o build de produção |
| `e2e` | cada domínio por HTTPS e o redirecionamento de HTTP; CSP e demais cabeçalhos no app, no site e na docs; o CDN serve o `cluvino.js` com os cabeçalhos certos e nada fora de `/v1`; o configurador abre com a prévia; a loja carrega o Cluvino e ele reage à compra; `cluvino(...)` chamado antes de o script carregar funciona |

Testes de unidade (Vitest), do `normalizar()` e das regras de detecção:

```bash
docker compose exec widget npm run unitarios
```

O build do widget falha se o `cluvino.js` passar de 35 KB com gzip.

## Detecção

O Cluvino percebe o que acontece no site em quatro camadas, todas no navegador do visitante e sem mandar nada para lugar nenhum. Não existe IA olhando o site em tempo real.

| Camada | Como funciona | Código |
| --- | --- | --- |
| 1. dataLayer | lê os eventos de e-commerce do GA4 e do GTM (`purchase`, `add_to_cart`…) e envolve o `push` sem mudar nada para o Google | `apps/widget/src/deteccao/datalayer.ts` |
| 2. Regras | montadas na aba Detecção: endereço, clique (texto ou seletor), elemento que aparece, tempo e rolagem; uma vez por página, por visita ou sempre | `apps/widget/src/deteccao/regras.ts` |
| 3. Atributos | `data-cluvino-evento="compra"` no clique e `data-cluvino-ao-aparecer="erro"` | `apps/widget/src/deteccao/atributos.ts` |
| 4. API | `cluvino("evento", "compra")` | `apps/widget/src/index.ts` |

Cada camada roda isolada: um erro nela não derruba as outras nem o site e só aparece no modo de teste. Abra o site com `#cluvino-teste` no endereço para ver o painel (o `cluvino-teste.js` vem à parte, do mesmo CDN, e não pesa para os visitantes).

`view_search_results` só conta como "sem resultado" quando trouxer `results`, `search_results` ou `number_of_results` igual a 0, ou `ecommerce.items` vazio. Sem nenhum desses campos, não dispara.

"Uma vez por visita" guarda só os IDs das regras disparadas na `sessionStorage` da aba, que some quando ela fecha. O widget não lê cookies, campos, textos digitados nem o `localStorage` do site.

As lojas de exemplo de cada camada ficam em https://loja.cluvino.localhost.

### Assistente de detecção

Na aba Detecção, **Detectar automaticamente** pede à API para visitar algumas páginas públicas do domínio do site e sugerir regras. Cada sugestão é aprovada ou ignorada uma por uma; nada é aplicado sem aprovação.

- As heurísticas (`apps/api/src/detector/heuristicas.ts`) acham páginas de obrigado, botões de carrinho e de finalizar, mensagens de erro, o aviso de busca sem resultado, a `dataLayer` e a plataforma (Shopify, Nuvemshop, WooCommerce, VTEX, Wix, WordPress). Sem IA, elas já funcionam.
- Com `IA_PROVEDOR` (`anthropic` ou `openai`) e `IA_CHAVE`, uma IA escolhe e explica os candidatos. Ela recebe só os candidatos, marcados como dado não confiável, e não tem ferramentas. A resposta é tratada como hostil: só valem IDs de candidatos que existem, e a explicação vira texto curto e puro.
- Contra SSRF: só `http` e `https` nas portas 80 e 443; o DNS é resolvido uma vez, todos os IPs são conferidos e a conexão vai no IP conferido (contra DNS rebinding); no máximo 3 redirecionamentos, cada um checado de novo e só dentro do domínio; 2 MB por página, 10 páginas e 15 segundos por detecção; respeita o `robots.txt`.
- `DETECTOR_HOSTS_PERMITIDOS` libera hosts internos só em dev e testes (`loja.cluvino.localhost`). Em produção ela fica vazia, e a API não sobe se não estiver.
- Limite de 20 detecções por usuário por dia e de 600 tokens por chamada à IA. A `IA_CHAVE` fica só no servidor.
- O conteúdo baixado não fica guardado: só as sugestões, na tabela `deteccoes`, apagadas depois de 90 dias.

### Teste visual das animações

O teste captura cada humor (`HUMORES`) e cada evento (`EVENTOS_PADRAO`) nos instantes 0, 300 e 1200 ms depois do comando, em computador (1280 px) e celular (390 px). São 144 capturas da região do widget, comparadas pixel a pixel (`maxDiffPixels: 0`).

Para as capturas serem iguais a cada execução, o teste controla o tempo, mas não muda o código do widget:

- relógio falso do Playwright (`page.clock`), parado antes de o script do widget carregar;
- `performance.now()` e `requestAnimationFrame` derivados do `Date.now()` falso (o `performance.now()` falso começa com um deslocamento que varia a cada execução);
- `Math.random` com semente fixa;
- linha do tempo de animações do Chromium parada (CDP `Animation.setPlaybackRate 0`), com as animações da Web Animations API e as transições CSS posicionadas pelo relógio falso;
- **sem** `reducedMotion: "reduce"`, porque o Cluvino desliga as animações nesse modo.

A imagem do Playwright é fixa (`v1.65.1-noble`, por digest). Imagem ou fonte diferente muda pixels.

```bash
sh scripts/teste-visual.sh                      # só o visual
sh scripts/teste-visual.sh --repeat-each 4      # confere que é estável
sh scripts/teste-visual.sh -g "evento compra"   # um caso só
```

A linha de base foi gravada com o código original do zip (fase 1). Para rodar contra ele de novo:

```bash
unzip mascote-app.zip -d _original
ANTES=$(date -u -d '7 days ago' +%Y-%m-%dT%H:%M:%SZ)
MSYS_NO_PATHCONV=1 docker run --rm -v "$PWD/_original/mascote-app:/w" -w /w \
  node:24.22.1-bookworm-slim@sha256:be8204d4bd327363357f532187b752ff62759c31bedf98e9e18fc08c9cbd605c \
  sh -c "npm install --ignore-scripts --no-audit --before=$ANTES && npm run build"
PASTA_VISUAL=_original/mascote-app/dist PREFIXO=mascote sh scripts/teste-visual.sh
```

O original usa `npm install` porque o zip não traz `package-lock.json`. Ele roda com `--ignore-scripts` e `--before` de 7 dias, e o resultado é idêntico byte a byte ao `dist/v1/mascote.js` do zip.

**Nunca regrave a linha de base** (`--update-snapshots`) para fazer um teste passar. Ela é o que garante que as animações não mudaram.


## Site institucional

`apps/site` é Astro estático. O Cluvino animado entra como ilha React (`@astrojs/react`, `client:visible`); antes de hidratar, o SVG fica escondido. O próprio site usa o widget real no canto, carregado do CDN com o ID `CLUVINO_SITE_ID` (o site de demonstração `cluvinoo`, criado pela migração).

Os planos da página de Preços ficam em `apps/site/src/dados/precos.ts`. As perguntas frequentes, em `apps/site/src/dados/perguntas.ts`.

```bash
# build de produção: gera dist/ com sitemap-index.xml e _csp-scripts.txt
URL_SITE=https://cluvino.com URL_APP=https://app.cluvino.com URL_DOCS=https://docs.cluvino.com \
URL_API=https://api.cluvino.com URL_CDN=https://cdn.cluvino.com CLUVINO_SITE_ID=cluvinoo \
npm run build -w @cluvino/site
```

O `_csp-scripts.txt` tem os hashes SHA-256 de todos os scripts inline que o Astro gera. A CSP de produção libera só esses scripts inline pelo hash, sem `unsafe-inline` em `script-src`.


## Documentação

`apps/docs` é Astro Starlight, com busca (Pagefind), modo escuro e navegação lateral. As páginas ficam em `apps/docs/src/content/docs/`; as de personalização mostram o Cluvino animado de verdade (`apps/docs/src/componentes/Vivo.tsx`).

A busca só existe no build de produção. Por isso o serviço `docs` faz um build ao subir e depois fica no modo de desenvolvimento, com recarga automática. Depois de mudar a documentação, `docker compose restart docs` refaz o build e a busca. A CSP da docs tem `'wasm-unsafe-eval'`, que libera só a compilação do WebAssembly do Pagefind, não o `eval` de JavaScript.

## Monorepo

```
packages/nucleo   o personagem (React; no widget o Preact entra no lugar)
packages/config   a ConfigSite: tipos, padrão, normalizar
packages/ui       CSS comum: variáveis e classes cv-
apps/widget       gera dist/v1/cluvino.js com esbuild
apps/app          app do cliente (Vite + React)
apps/site         site institucional (Astro, fase 7)
apps/docs         documentação (Astro Starlight, fase 8)
infra/            Caddyfile e Dockerfiles
exemplos/         lojas de teste, em loja.cluvino.localhost
testes/           Playwright
```

Os pacotes não têm passo de build: cada um exporta o TypeScript direto, e quem usa compila. As importações são de mão única: `nucleo` não importa nenhum pacote interno, `config` só importa `nucleo` e `widget` importa os dois. O app importa os três, inclusive o `montar` do widget para a prévia.

```bash
npm run tipos          # tsc --noEmit em cada workspace
npm run build:widget   # precisa de URL_API e URL_CDN
```

O componente se chama `Cluvino`, e `Mascote` continua exportado como apelido para não quebrar o que já existe.

## Graphify

O Graphify gera um grafo do código para consultas rápidas (o que depende de quê, onde algo está).

Instalar na máquina (uma vez):

```bash
uv tool install graphifyy      # ou: pipx install graphifyy
```

Ligar no projeto (já feito e versionado no `CLAUDE.md` e em `.claude/settings.json`; os hooks de git são por máquina):

```bash
graphify claude install   # seção do graphify no CLAUDE.md e hook do Claude Code
graphify hook install     # hooks de git que atualizam o grafo a cada commit
```

Usar:

```bash
graphify query "como o widget lê a configuração?"
graphify path "normalizar()" "Widget"
graphify explain "ConfigSite"
graphify update .         # atualiza o grafo depois de mudar código
```

No Claude Code, `/graphify .` refaz o grafo inteiro. O `graphify-out/` fica fora do git: é gerado de novo em cada máquina.

## unslop (revisão de design de interface)

O plugin [unslop](https://github.com/heydamir/unslop), de Damir Sokolovsky (CC BY 4.0), está ligado no projeto pelo `.claude/settings.json`. Ele revisa telas com cara de "feitas por IA" e propõe uma direção antes de editar. Cada pessoa roda uma vez, na sua cópia do projeto:

```bash
claude plugin marketplace add heydamir/unslop
claude plugin install unslop@heydamir --scope project
```

Depois, numa sessão nova do Claude Code: `/unslop <tela>`. Ele não mexe nas animações do Cluvino, que são fixas (seção 2 da especificação).

## Segurança

Veja [SECURITY.md](SECURITY.md) para relatar uma falha.

Cadeia de suprimentos (seção S1 da especificação):

- `.npmrc` com `ignore-scripts=true`, `save-exact=true`, `min-release-age=7` (nada publicado há menos de 7 dias) e `engine-strict=true`.
- Instalação sempre com `npm ci`, nunca `npm install`, no Docker e no CI.
- `engines.node` em `>=24.22.1`, por causa da CVE-2026-111497.
- Imagens base fixadas por versão e digest. A imagem Node aplica as correções do Debian e troca o npm embutido por uma versão corrigida. O Caddy é compilado com `golang.org/x/net` corrigido, até sair uma versão oficial com a correção.
- CI (`.github/workflows/ci.yml`): gitleaks no histórico inteiro; `npm ci`, `npm audit --audit-level=high` e `npm audit signatures`; tipos e build do widget; endurecimento do compose; Trivy nas imagens; testes visuais e de ponta a ponta. Ações fixadas por SHA e `permissions: contents: read`.
- O Trivy roda por imagem fixada por digest, e não pela `trivy-action`: em março de 2026 as versões 0.69.4 a 0.69.6 e as tags da action foram adulteradas.
- Dependabot para npm, Docker, Docker Compose e GitHub Actions, agrupado e com espera de 7 dias.
- Hook de pre-commit com gitleaks (`sh scripts/instalar-hooks.sh`).

Navegador (S7): CSP sem `unsafe-inline` e sem `unsafe-eval` em `script-src` e com `frame-ancestors 'none'` no app, no site e na docs, mais `nosniff`, `Referrer-Policy` e `Permissions-Policy`. O app tem `Cross-Origin-Opener-Policy` e envia relatos de violação (`report-to`). Em `style-src` o `'unsafe-inline'` é risco aceito, porque o Cluvino anima por estilos inline. O HSTS entra só em produção (fase 9).

Widget (S6): o CSS do Shadow DOM entra por `adoptedStyleSheets`, então o widget funciona em sites com CSP rígida. O `cluvino.js` sai com `Content-Type: text/javascript; charset=utf-8`, `nosniff` e `Cross-Origin-Resource-Policy: cross-origin`.

Antes de adicionar um pacote:

```bash
npm view <pacote>             # existe? repositório conhecido? mantenedores estáveis?
npm view <pacote> time        # a versão tem mais de 7 dias?
```

Cada dependência nova leva o motivo, numa linha, na mensagem do commit.

**Se um segredo for commitado:** o repositório é público, então trate o segredo como vazado. Troque o segredo primeiro. Apagar o commit não basta.
