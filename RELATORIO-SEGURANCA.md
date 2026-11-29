# Relatório de segurança (fase 10)

Revisão final do Cluvino (S11), feita em 29/11/2026 sobre o código inteiro, com análise estática, varredura dinâmica e testes contra o build de produção.

**Resultado:** nenhum achado alto ou crítico aberto. Dois achados médios, um baixo e dois do CodeQL foram corrigidos. A regra `js/missing-rate-limiting` do CodeQL foi excluída por ser falso positivo (ver abaixo). Os riscos aceitos estão no fim, com o motivo.

## O que foi checado

| Área | Como | Resultado |
| --- | --- | --- |
| Contas e sessão (S3) | leitura de `rotas/contas.ts`, `rotas/conta.ts`, `sessao.ts`, `seguranca/*` e testes `api` | ok, menos o achado 2 |
| Autorização e IDOR (S4) | toda consulta com `:id` filtra por `usuario_id` no próprio `where`; testes de IDOR em todas as rotas | ok |
| SQL injection | todo SQL com parâmetros (`$1`); testes nos campos de login, nome e domínio | ok |
| CSRF | `Origin` igual a `URL_APP` ou `Sec-Fetch-Site: same-origin` em todo método que muda algo; nenhum `GET` muda estado | ok |
| Corpo e compressão | 64 KB no nginx e no Express; `Content-Encoding` recusado com 415 (CVE-2026-111497) | ok |
| Rota pública `/v1` | só sites de conta confirmada; ID fora do formato não consulta o banco; limite por IP | ok |
| Detector (S5) | SSRF (rebinding, `[::1]`, IP decimal, redirecionamento), `robots.txt`, injeção de prompt com IA falsa | ok |
| Widget (S6) | lint proíbe `eval`, `new Function`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `setTimeout` com texto e `dangerouslySetInnerHTML`; o build do widget roda o lint antes | ok |
| XSS (S7) | teste `e2e/xss.spec.ts`: configuração e nome com `<script>`, `onerror=`, `javascript:` e CSS malicioso no widget e no app | nada executa |
| Cabeçalhos (S7) | `prod/csp.spec.ts` contra o `docker-compose.prod.yml`: CSP aplicada (não Report-Only), hashes no site e na docs, HSTS, nosniff, Referrer-Policy, Permissions-Policy, COOP e `report-to` no app, `Server` sem versão | ok, depois do achado 1 |
| Análise estática | `eslint-plugin-security` (API, widget, pacotes, scripts) e CodeQL `security-extended` no CI, que falha com alerta de severidade 7 ou mais | lint limpo; CodeQL: 4 alertas, 2 corrigidos (itens 4 e 5), 2 falso positivo com a regra excluída (ver abaixo) |
| Varredura dinâmica | OWASP ZAP 2.17.0 baseline contra site, app, docs e API da produção local (`scripts/zap.sh`) | 0 FAIL, 0 WARN fora dos riscos aceitos |
| Contêineres e imagens (S8) | `scripts/conferir-compose.mjs` (dev, testes, zap e produção); Trivy nas 6 imagens | ok |
| Segredos | gitleaks no histórico inteiro, no CI e no pre-commit | nada encontrado |

## O que foi corrigido nesta fase

1. **Resposta de erro sem os cabeçalhos de segurança (médio, achado do ZAP).** No Caddy, usado até então, um 404 saía sem HSTS, nosniff, Referrer-Policy e Permissions-Policy. Depois a borda passou para o nginx: todo `add_header` usa `always`, que vale também para 404 e 502. Cada `location` com cabeçalho próprio inclui de novo o `seguranca.conf`, porque no nginx um `add_header` na `location` apaga os herdados (`infra/nginx/`). Teste: "resposta de erro (404) também leva os cabeçalhos de segurança", que passou contra o nginx de produção.
2. **Tempo de resposta revelava se o e-mail tem conta (médio).** Em `POST /api/senha/esqueci` e `POST /api/contas`, o trabalho no banco que só existe quando o e-mail tem conta era esperado antes de responder. A diferença de alguns milissegundos dava para medir. Correção: esse trabalho roda depois da resposta (`depois()` em `rotas/contas.ts`). As respostas já eram iguais no texto.
3. **Regex com quantificadores aninhados (baixo, achado do `eslint-plugin-security`).** A validação de e-mail e de domínio em `validacao.ts` e a montagem de RegExp dinâmica nas heurísticas do detector foram reescritas sem regex vulnerável a ReDoS.

4. **Regex sem âncora na detecção da plataforma (CodeQL `js/regex/missing-regexp-anchor`).** Só dava nome à plataforma da loja e não validava endereço, mas agora é feita com trechos fixos do HTML.
5. **Chamada dinâmica no servidor de teste (CodeQL `js/unvalidated-dynamic-method-call`).** `detector.test.ts` só chama rota própria (`Object.hasOwn`).

### Regra excluída: `js/missing-rate-limiting` (CodeQL)

Havia 2 alertas: `POST /api/sites/:id/detectar` (`rotas/deteccao.ts`) e `POST /api/2fa/iniciar` (`rotas/conta.ts`). A regra só reconhece pacotes como `express-rate-limit`. As duas rotas já passam pelo limite por IP da classe `Taxa`, aplicado a todo o `/api` em `app.ts`. A detecção também tem 20 por dia e uma por vez por usuário. Com a decisão do dono do projeto, a regra foi excluída no `codeql.yml`, e o motivo ficou escrito lá. Quem criar uma rota nova em `/api` continua coberto pela `Taxa`; rota fora do `/api` precisa de limite próprio.

## Riscos aceitos

| Risco | Por que fica |
| --- | --- |
| `style-src 'unsafe-inline'` na CSP | o Preact e o Astro escrevem `style=` inline nas animações e nas ilhas. Sem script inline (bloqueado por hash), CSS inline só serve para mudar a aparência, não para rodar código |
| Sem SRI no `/v1/cluvino.js` do nosso próprio site | o `/v1/` muda a cada versão 1.x. Quem quer SRI usa a versão fixa (`/v1.0.0/`), que tem o hash publicado |
| Sem `Cross-Origin-Embedder-Policy` | nenhuma página precisa de isolamento entre origens. O widget é carregado de outra origem de propósito |
| `Cache-Control` público em páginas estáticas | é o que segura picos de visita (S9). Nenhuma delas tem dado de usuário |
| `Server: nginx` (sem versão) | o nginx oficial não permite tirar o cabeçalho sem um módulo de terceiros; `server_tokens off` esconde a versão, que é o que importa (regra 10036 do ZAP) |
| Limites e contadores em memória | o alvo é uma VPS com uma instância da API. Com mais de uma, os contadores vão para o Postgres ou o Redis (comentado em `seguranca/limite.ts`) |
| Erro detalhado do Astro em dev (`/@fs/...` responde 500 com detalhes) | só existe no servidor de desenvolvimento. A produção é estática e passa no ZAP |
| CSP Report-Only e sem HSTS em dev | exigido pela especificação (S7): o Vite e o Astro injetam scripts inline para recarregar a página |

## Como repetir

```bash
npm run lint && npm run unitarios                 # lint de segurança e unidade
docker compose run --rm testes                    # api, e2e (com xss) e visual
docker compose --profile zap run --rm zap         # ZAP em dev (só informa)
# com a produção local no ar (README, "Conferir a produção localmente"):
sh scripts/zap.sh                                 # ZAP em produção, falha com cabeçalho faltando
```

O CodeQL roda no CI a cada push e toda segunda-feira.
