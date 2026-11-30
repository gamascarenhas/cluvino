/* Assistente de detecção pela API (seção 14 e S5): só heurísticas, robots.txt, bloqueio de endereço interno. */
import { expect, test } from "@playwright/test";
import { contaPronta } from "./ajuda";

const LOJA = new URL(process.env.URL_LOJA!).hostname;

test("detecta na loja de exemplo só com heurísticas, sem IA", async () => {
  test.setTimeout(60_000);
  const { ctx } = await contaPronta();
  const s = await (await ctx.post("/api/sites", { data: { nome: "Loja", dominio: LOJA } })).json();
  const r = await ctx.post(`/api/sites/${s.id}/detectar`);
  expect(r.status()).toBe(200);
  const d = await r.json();
  expect(d.ia).toBeNull();
  expect(d.paginas).toBeGreaterThan(1);
  expect(d.paginas).toBeLessThanOrEqual(10);
  const regras = d.sugestoes.map((x: { regra: { gatilho: { tipo: string }; evento: string } }) => `${x.regra.gatilho.tipo}:${x.regra.evento}`);
  expect(regras).toEqual(expect.arrayContaining(["endereco:compra", "clique:carrinho", "aparece:erro", "aparece:semResultado"]));
  expect(d.sugestoes[0].explicacao).toMatch(/\w/);
  // robots.txt: nada da área privada
  expect(JSON.stringify(d.sugestoes)).not.toMatch(/privado|secreto/);
});

test("bloqueia endereço interno que não está em DETECTOR_HOSTS_PERMITIDOS", async () => {
  const { ctx } = await contaPronta();
  // email.cluvino.localhost resolve para a rede interna do Docker e não está liberado
  const s = await (await ctx.post("/api/sites", { data: { nome: "Interno", dominio: "email.cluvino.localhost" } })).json();
  const r = await ctx.post(`/api/sites/${s.id}/detectar`);
  expect(r.status()).toBe(400);
  expect((await r.json()).erro).toContain("não pode visitar");
});

test("sem domínio, pede o domínio; site de outro usuário responde 404", async () => {
  const a = await contaPronta(), b = await contaPronta();
  const s = await (await a.ctx.post("/api/sites", { data: { nome: "Sem domínio" } })).json();
  expect((await a.ctx.post(`/api/sites/${s.id}/detectar`)).status()).toBe(400);
  expect((await b.ctx.post(`/api/sites/${s.id}/detectar`)).status()).toBe(404);
});

test("limite de 20 detecções por dia: conta as que falham e não zera ao apagar e recriar o site", async () => {
  test.setTimeout(60_000);
  const { ctx } = await contaPronta();
  const novoSite = async () => (await (await ctx.post("/api/sites", { data: { nome: "Limite", dominio: "email.cluvino.localhost" } })).json()).id as string;
  const id = await novoSite();
  // endereço interno: cada tentativa falha rápido com 400, mas conta
  for (let i = 0; i < 20; i++) expect((await ctx.post(`/api/sites/${id}/detectar`)).status()).toBe(400);
  expect((await ctx.post(`/api/sites/${id}/detectar`)).status()).toBe(429);
  expect((await ctx.delete(`/api/sites/${id}`)).status()).toBe(204);
  expect((await ctx.post(`/api/sites/${await novoSite()}/detectar`)).status()).toBe(429);
});
