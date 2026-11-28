# Cluvino

Cluvino é um mascote animado que entra no site dos clientes com uma linha de código, fica num canto da tela e reage ao que o visitante faz: compra, carrinho, erro de pagamento, busca sem resultado.

A especificação completa do produto está em [ESPECIFICACAO.md](ESPECIFICACAO.md). A entrega é feita por fases, descritas na seção 15 dela.

## Estado atual: fase 1

| Pronto | Onde |
| --- | --- |
| Código original do zip, só para leitura | `_original/mascote-app/` (fora do git; extraia do `mascote-app.zip`) |
| Linha de base visual das animações, gravada com o código original | `testes/visual/base/` |
| Teste visual (Playwright) | `testes/visual/animacoes.spec.ts` |
| Base de segurança da cadeia de suprimentos | `.npmrc`, `.github/`, `SECURITY.md`, `scripts/hooks/pre-commit` |

As próximas fases montam o monorepo, o Docker, a API, o app, o site e a documentação.

## Requisitos

- Docker Desktop
- Git Bash (no Windows)
- Node 24.22.1 ou mais novo, só se for rodar algo fora do Docker

## Primeiros passos depois de clonar

```bash
# 1. extrair o código original (só leitura, fica fora do git)
unzip mascote-app.zip -d _original

# 2. instalar o hook que barra segredos no commit
sh scripts/instalar-hooks.sh

# 3. compilar o original, para o teste visual ter o que comparar
ANTES=$(date -u -d '7 days ago' +%Y-%m-%dT%H:%M:%SZ)
MSYS_NO_PATHCONV=1 docker run --rm -v "$PWD/_original/mascote-app:/w" -w /w \
  node:24.22.1-bookworm-slim@sha256:be8204d4bd327363357f532187b752ff62759c31bedf98e9e18fc08c9cbd605c \
  sh -c "npm install --ignore-scripts --no-audit --before=$ANTES && npm run build"

# 4. rodar o teste visual
sh scripts/teste-visual.sh
```

O passo 3 usa `npm install` porque o zip não traz `package-lock.json`. Ele roda com `--ignore-scripts` e `--before` de 7 dias, e o resultado é idêntico byte a byte ao `dist/v1/mascote.js` que vem no zip.

## Teste visual das animações

O teste captura cada humor (`HUMORES`) e cada evento (`EVENTOS_PADRAO`) nos instantes 0, 300 e 1200 ms depois do comando, em computador (1280 px) e celular (390 px). São 144 capturas da região do widget, comparadas pixel a pixel (`maxDiffPixels: 0`).

Para as capturas serem iguais a cada execução, o teste controla o tempo, mas não muda o código do widget:

- relógio falso do Playwright (`page.clock`), parado antes de o script do widget carregar;
- `performance.now()` e `requestAnimationFrame` derivados do `Date.now()` falso (o `performance.now()` falso começa com um deslocamento que varia a cada execução);
- `Math.random` com semente fixa;
- linha do tempo de animações do Chromium parada (CDP `Animation.setPlaybackRate 0`), com as animações da Web Animations API e as transições CSS posicionadas pelo relógio falso;
- **sem** `reducedMotion: "reduce"`, porque o mascote desliga as animações nesse modo.

A imagem do Playwright é fixa (`v1.65.1-noble`, por digest). Imagem ou fonte diferente muda pixels.

```bash
sh scripts/teste-visual.sh                      # compara com a linha de base
sh scripts/teste-visual.sh --repeat-each 4      # confere que é estável
sh scripts/teste-visual.sh -g "evento compra"   # um caso só
```

Na fase 2, depois da troca de nome, o mesmo teste roda contra o build do `apps/widget`, com `PREFIXO=cluvino` e `PASTA_VISUAL` apontando para o novo `dist/`. Ele precisa passar **sem** regravar nenhuma captura.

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

No Claude Code, `/graphify .` refaz o grafo inteiro. O `graphify-out/` fica fora do git: é gerado de novo em cada máquina. O código original foi mapeado com `/graphify _original/mascote-app --no-gitignore`.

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
- CI (`.github/workflows/ci.yml`): gitleaks no histórico inteiro, `npm ci`, `npm audit --audit-level=high` e `npm audit signatures`. Ações fixadas por SHA e `permissions: contents: read`.
- Dependabot para npm, Docker, Docker Compose e GitHub Actions, agrupado e com espera de 7 dias.
- Hook de pre-commit com gitleaks (`sh scripts/instalar-hooks.sh`).

Antes de adicionar um pacote:

```bash
npm view <pacote>             # existe? repositório conhecido? mantenedores estáveis?
npm view <pacote> time        # a versão tem mais de 7 dias?
```

Cada dependência nova leva o motivo, numa linha, na mensagem do commit.

**Se um segredo for commitado:** o repositório é público, então trate o segredo como vazado. Troque o segredo primeiro. Apagar o commit não basta.
