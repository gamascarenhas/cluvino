/* Sites, IDOR, configuração maliciosa e a rota pública (seção 14 e S11). */
import { expect, test, request as pw } from "@playwright/test";
import { API, contaPronta, direto, novaSenha, novoEmail } from "./ajuda";

const publica = () => pw.newContext({ baseURL: API, ignoreHTTPSErrors: true });

test("criar, ler, salvar, duplicar e apagar site", async () => {
  const { ctx } = await contaPronta();
  const criado = await ctx.post("/api/sites", { data: { nome: "Minha loja", dominio: "https://www.MinhaLoja.com.br/produtos" } });
  expect(criado.status()).toBe(201);
  const s = await criado.json();
  expect(s.id).toMatch(/^[23456789abcdefghjkmnpqrstuvwxyz]{8}$/);
  expect(s.dominio).toBe("www.minhaloja.com.br");
  expect(s.config.versao).toBe(1);

  const salvo = await ctx.put(`/api/sites/${s.id}`, { data: { nome: "Loja nova", config: { personagem: { forma: "bolha", cor: "azul" } } } });
  expect(salvo.status()).toBe(200);
  expect((await salvo.json()).config.personagem).toMatchObject({ forma: "bolha", cor: "azul" });
  expect((await (await ctx.get(`/api/sites/${s.id}`)).json()).nome).toBe("Loja nova");

  const copia = await (await ctx.post(`/api/sites/${s.id}/duplicar`)).json();
  expect(copia.id).not.toBe(s.id);
  expect(copia.nome).toBe("Loja nova (cópia)");
  expect(copia.config.personagem.forma).toBe("bolha");
  expect(await (await ctx.get("/api/sites")).json()).toHaveLength(2);

  expect((await ctx.delete(`/api/sites/${s.id}`)).status()).toBe(204);
  expect((await ctx.get(`/api/sites/${s.id}`)).status()).toBe(404);
  expect(await (await ctx.get("/api/sites")).json()).toHaveLength(1);
});

test("IDOR: um usuário não lê, salva, duplica nem apaga o site de outro", async () => {
  const a = await contaPronta(), b = await contaPronta();
  const site = await (await a.ctx.post("/api/sites", { data: { nome: "Da Ana" } })).json();
  const id = site.id;
  // 404, nunca 403: não confirma que o site existe
  expect((await b.ctx.get(`/api/sites/${id}`)).status()).toBe(404);
  expect((await b.ctx.put(`/api/sites/${id}`, { data: { nome: "roubado" } })).status()).toBe(404);
  expect((await b.ctx.post(`/api/sites/${id}/duplicar`)).status()).toBe(404);
  expect((await b.ctx.get(`/api/sites/${id}/instalacao`)).status()).toBe(404);
  expect((await b.ctx.delete(`/api/sites/${id}`)).status()).toBe(404);
  expect(await (await b.ctx.get("/api/sites")).json()).toHaveLength(0);
  const intacto = await (await a.ctx.get(`/api/sites/${id}`)).json();
  expect(intacto.nome).toBe("Da Ana");
});

test("sem sessão, as rotas de site respondem 401", async () => {
  const d = await direto();
  expect((await d.get("/api/sites")).status()).toBe(401);
  expect((await d.post("/api/sites", { data: { nome: "x" } })).status()).toBe(401);
});

test("configuração maliciosa é limpa antes de salvar", async () => {
  const { ctx } = await contaPronta();
  const r = await ctx.post("/api/sites", {
    data: {
      nome: "Maliciosa",
      config: JSON.parse(`{
        "personagem": { "forma": "<img src=x onerror=alert(1)>", "cor": "red;}</style><script>alert(1)</script>", "chapeu": "coroa", "corChapeu": "url(javascript:alert(1))" },
        "clique": { "acao": "link", "link": "javascript:alert(1)" },
        "comportamento": { "humor": "inexistente", "cochilarApos": 999999 },
        "posicao": { "distancia": -50 },
        "__proto__": { "poluido": true },
        "eventos": { "__proto__": { "humor": "feliz" }, "<script>": { "humor": "feliz" } },
        "extra": "<script>alert(1)</script>"
      }`),
    },
  });
  expect(r.status()).toBe(201);
  const c = (await r.json()).config;
  const texto = JSON.stringify(c);
  expect(texto).not.toMatch(/script|javascript|onerror|<|poluido|extra/i);
  expect(c.personagem.forma).toBe("balao");
  expect(c.personagem.cor).toBe("coral");
  expect(c.personagem.corChapeu).toBeNull();
  expect(c.clique).toEqual({ acao: "evento", link: null });
  expect(c.comportamento.humor).toBe("normal");
  expect(c.comportamento.cochilarApos).toBeLessThanOrEqual(3600);
  expect(c.posicao.distancia).toBeGreaterThanOrEqual(0);
  expect(Object.keys(c.eventos)).toEqual([]);
});

test("SQL injection em login, nome e domínio não passa", async () => {
  const d = await direto();
  const login = await d.post("/api/sessao", { data: { email: "' or 1=1 --", senha: "' or '1'='1" } });
  expect(login.status()).toBe(401);
  const { ctx } = await contaPronta();
  const nome = "Loja'); drop table usuarios; --";
  const s = await (await ctx.post("/api/sites", { data: { nome } })).json();
  expect(s.nome).toBe(nome);
  expect((await ctx.put(`/api/sites/${s.id}`, { data: { dominio: "x.com'; drop table sites; --" } })).status()).toBe(400);
  expect((await ctx.get("/api/sites")).status()).toBe(200);
  expect((await ctx.get("/api/eu")).status()).toBe(200);
});

test("rota pública: CORS, cache, ETag e 304", async () => {
  const { ctx } = await contaPronta();
  const s = await (await ctx.post("/api/sites", { data: { nome: "Pública", config: { personagem: { cor: "verde" } } } })).json();
  const p = await publica();
  const r = await p.get(`/v1/sites/${s.id}.json`);
  expect(r.status()).toBe(200);
  const h = r.headers();
  expect(h["access-control-allow-origin"]).toBe("*");
  expect(h["cache-control"]).toBe("public, max-age=300");
  expect(h["content-type"]).toContain("application/json");
  expect(h["etag"]).toBeTruthy();
  const corpo = await r.json();
  expect(corpo.personagem.cor).toBe("verde");
  // só a configuração, nada além
  expect(Object.keys(corpo).sort()).toEqual(["clique", "comportamento", "deteccao", "eventos", "personagem", "posicao", "versao"]);
  const r304 = await p.get(`/v1/sites/${s.id}.json`, { headers: { "If-None-Match": h["etag"] } });
  expect(r304.status()).toBe(304);
});

test("rota pública: 404 curto em JSON, e ID fora do formato nem consulta o banco", async () => {
  const p = await publica();
  for (const id of ["abcdefgh", "xxx", "../../etc/passwd", "ABCDEFGH", "a'or'1=1", "aaaaaaaaaaaaaaaa"]) {
    const r = await p.get(`/v1/sites/${encodeURIComponent(id)}.json`);
    expect(r.status(), id).toBe(404);
    expect(Object.keys(await r.json())).toContain("erro");
  }
  expect((await p.get("/api/eu")).status()).toBe(404);
});

test("visto_em só conta com Origin do domínio cadastrado ou de um subdomínio", async () => {
  const { ctx } = await contaPronta();
  const site = async () => (await (await ctx.post("/api/sites", { data: { nome: "Inst", dominio: "minhaloja.com.br" } })).json()).id as string;
  const p = await publica();
  const instalado = async (id: string) => (await (await ctx.get(`/api/sites/${id}/instalacao`)).json()).instalado;

  const semOrigem = await site();
  await p.get(`/v1/sites/${semOrigem}.json`);
  expect(await instalado(semOrigem)).toBe(false);

  const outro = await site();
  await p.get(`/v1/sites/${outro}.json`, { headers: { Origin: "https://minhaloja.com.br.atacante.com" } });
  await p.get(`/v1/sites/${outro}.json`, { headers: { Origin: "https://outraloja.com.br" } });
  expect(await instalado(outro)).toBe(false);

  const certo = await site();
  await p.get(`/v1/sites/${certo}.json`, { headers: { Origin: "https://www.minhaloja.com.br" } });
  const r = await (await ctx.get(`/api/sites/${certo}/instalacao`)).json();
  expect(r.instalado).toBe(true);
  expect(r.vistoEm).toBeTruthy();

  const porReferer = await site();
  await p.get(`/v1/sites/${porReferer}.json`, { headers: { Referer: "https://minhaloja.com.br/obrigado" } });
  expect(await instalado(porReferer)).toBe(true);
});

test("site de conta sem e-mail confirmado não é publicado", async () => {
  const email = novoEmail(), senha = novaSenha();
  const d = await direto();
  await d.post("/api/contas", { data: { nome: "Sem confirmar", email, senha } });
  const { contexto } = await import("./ajuda");
  const ctx = await contexto();
  expect((await ctx.post("/api/sessao", { data: { email, senha } })).status()).toBe(200);
  const s = await (await ctx.post("/api/sites", { data: { nome: "Ainda não" } })).json();
  expect((await (await publica()).get(`/v1/sites/${s.id}.json`)).status()).toBe(404);
});

test("o site de demonstração existe desde a primeira subida", async () => {
  const r = await (await publica()).get("/v1/sites/cluvinoo.json");
  expect(r.status()).toBe(200);
  expect((await r.json()).versao).toBe(1);
});
