/* Proteções na borda: CSRF, tamanho e compactação do corpo, erros sem detalhe interno (S2, S4, S11). */
import { expect, test } from "@playwright/test";
import { contaPronta, contexto, direto } from "./ajuda";

test("CSRF: com cookie e Origin de outro domínio, recusa com 403", async () => {
  const { ctx } = await contaPronta();
  const r = await ctx.post("/api/sites", { data: { nome: "x" }, headers: { Origin: "https://atacante.exemplo" } });
  expect(r.status()).toBe(403);
  const semOrigem = await ctx.delete("/api/sessao", { headers: { Origin: "" } });
  expect(semOrigem.status()).toBe(403);
  // GET não muda nada e segue livre
  expect((await ctx.get("/api/eu")).status()).toBe(200);
});

test("CSRF: Sec-Fetch-Site same-origin sem Origin é aceito", async () => {
  const d = await direto();
  const r = await d.post("/api/senha/esqueci", { data: { email: "a@exemplo.com.br" }, headers: { Origin: "", "Sec-Fetch-Site": "same-origin" } });
  expect(r.status()).toBe(202);
});

test("corpo maior que 64 KB é recusado", async () => {
  const ctx = await contexto();
  const r = await ctx.post("/api/contas", { data: { nome: "x".repeat(70 * 1024), email: "a@b.com", senha: "y" } });
  expect(r.status()).toBe(413);
  const d = await direto();
  expect((await d.post("/api/contas", { data: { nome: "x".repeat(70 * 1024) } })).status()).toBe(413);
});

test("corpo com Content-Encoding br ou gzip é recusado com 415 (CVE-2026-111497)", async () => {
  const d = await direto();
  for (const ce of ["br", "gzip", "deflate"]) {
    const r = await d.post("/api/contas", { data: Buffer.from("qualquer"), headers: { "Content-Type": "application/json", "Content-Encoding": ce } });
    expect(r.status(), ce).toBe(415);
  }
});

test("erro devolve mensagem curta e código de rastreio, sem detalhe interno", async () => {
  const d = await direto();
  const r = await d.post("/api/contas", { data: "{ isto não é json", headers: { "Content-Type": "application/json" } });
  expect(r.status()).toBe(400);
  const j = await r.json();
  expect(j.rastreio).toMatch(/^[0-9a-f]{8}$/);
  const texto = JSON.stringify(j);
  expect(texto).not.toMatch(/at \w|\/repo|node_modules|SyntaxError|select |stack/i);
  expect((await d.get("/api/nao-existe")).status()).toBe(404);
});

test("cabeçalhos de segurança nas respostas da API", async () => {
  const { ctx } = await contaPronta();
  const h = (await ctx.get("/api/eu")).headers();
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
  expect(h["content-security-policy"] ?? h["content-security-policy-report-only"]).toContain("frame-ancestors 'none'");
});

test("relatos de CSP do app são aceitos", async () => {
  const d = await direto();
  const r = await d.post("/api/csp", {
    data: [{ type: "csp-violation", body: { effectiveDirective: "script-src-elem", blockedURL: "https://mal.exemplo/x.js" } }],
    headers: { "Content-Type": "application/reports+json", Origin: "" },
  });
  expect(r.status()).toBe(204);
});
