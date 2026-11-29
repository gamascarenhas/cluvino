/* Fase 2: domínios .localhost, cabeçalhos de segurança (S7), CDN do widget (S6), configurador e loja.
   Roda dentro do Docker: docker compose run --rm testes */
import { test, expect } from "@playwright/test";
import { contaPronta } from "../api/ajuda";

const url = (nome: string) => {
  const v = process.env[nome];
  if (!v) throw new Error(`falta ${nome}`);
  return v;
};
const APP = url("URL_APP"), SITE = url("URL_SITE"), DOCS = url("URL_DOCS"), API = url("URL_API"), CDN = url("URL_CDN"), LOJA = url("URL_LOJA");

test("cada domínio responde por HTTPS", async ({ request }) => {
  for (const u of [SITE, DOCS, APP, LOJA]) expect((await request.get(u)).status(), u).toBe(200);
  expect((await request.get(`${CDN}/v1/cluvino.js`)).status()).toBe(200);
  const api = await request.get(`${API}/v1/sites/abc.json`);
  expect(api.status()).toBe(404);
  expect(api.headers()["content-type"]).toContain("application/json");
});

test("HTTP redireciona para HTTPS", async ({ request }) => {
  const r = await request.get(APP.replace("https://", "http://"), { maxRedirects: 0 });
  expect(r.status()).toBe(308);
  expect(r.headers()["location"]).toBe(`${APP}/`);
});

for (const [nome, endereco] of [["app", APP], ["site", SITE], ["docs", DOCS]] as const) {
  test(`cabeçalhos de segurança: ${nome}`, async ({ request }) => {
    const h = (await request.get(endereco)).headers();
    // em dev a CSP é Report-Only (o Vite injeta scripts); em produção, Content-Security-Policy
    const csp = h["content-security-policy"] ?? h["content-security-policy-report-only"];
    expect(csp, "CSP").toBeTruthy();
    const scriptSrc = csp.split(";").map((s) => s.trim()).find((s) => s.startsWith("script-src"))!;
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["permissions-policy"]).toBe("camera=(), microphone=(), geolocation=(), payment=()");
    // o nginx sempre manda "Server: nginx"; o que não pode sair é a versão
    expect(h["server"] ?? "").not.toMatch(/[0-9]/);
    if (nome === "app") {
      expect(h["cross-origin-opener-policy"]).toBe("same-origin");
      expect(csp).toContain("report-to csp");
      expect(h["reporting-endpoints"]).toContain("csp=");
    }
  });
}

test("o CDN serve o cluvino.js com os cabeçalhos certos e nada fora de /v1", async ({ request }) => {
  const r = await request.get(`${CDN}/v1/cluvino.js`);
  const h = r.headers();
  expect(h["content-type"]).toBe("text/javascript; charset=utf-8");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["cross-origin-resource-policy"]).toBe("cross-origin");
  expect(h["cache-control"]).toBe("public, max-age=300");
  expect((await r.body()).length).toBeGreaterThan(10_000);
  expect((await request.get(`${CDN}/exemplo-loja.html`)).status()).toBe(404);
});

test("o configurador abre no app com a prévia do Cluvino", async ({ browser }) => {
  const { ctx } = await contaPronta();
  const site = await (await ctx.post("/api/sites", { data: { nome: "Prévia" } })).json();
  const page = await (await browser.newContext({ storageState: await ctx.storageState(), ignoreHTTPSErrors: true })).newPage();
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.goto(`${APP}/sites/${site.id}`);
  await expect(page.getByRole("heading", { name: "Prévia" })).toBeVisible();
  // a prévia monta o mesmo widget do site do cliente
  await expect(page.locator(".previa cluvino-widget")).toHaveCount(1);
  await expect(page.locator(".previa .cluvino-caixa")).toBeVisible();
  // o código de instalação aponta para o CDN configurado
  await expect(page.locator("pre").first()).toContainText(`${CDN}/v1/cluvino.js`);
  await expect(page.locator("pre").first()).toContainText(`data-site="${site.id}"`);
  expect(erros).toEqual([]);
});

test("a loja de exemplo carrega o Cluvino do CDN e ele reage à compra", async ({ page }) => {
  await page.goto(LOJA);
  const cluvino = page.locator("svg.cluvino");
  await expect(cluvino).toBeVisible();
  await expect(cluvino).toHaveAttribute("data-humor", "normal");
  await page.getByRole("button", { name: "Comprar" }).click();
  await expect(cluvino).toHaveAttribute("data-humor", "pulando");
});

test("cluvino() chamado antes de o script carregar entra na fila e funciona", async ({ page }) => {
  // segura o cluvino.js até a página já ter chamado cluvino("humor", ...)
  let soltar!: () => void;
  const pronto = new Promise<void>((r) => (soltar = r));
  await page.route("**/v1/cluvino.js", async (rota) => { await pronto; await rota.continue(); });
  await page.goto(LOJA, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => (window as unknown as { cluvino: (...a: unknown[]) => void }).cluvino("humor", "triste"));
  soltar();
  await expect(page.locator("svg.cluvino")).toHaveAttribute("data-humor", "triste");
});

test("versões fixas: /v1.x.y/ com cache longo e versao.json com o integrity certo", async ({ request }) => {
  const info = await (await request.get(`${CDN}/v1/versao.json`)).json();
  expect(info.arquivo).toMatch(/^\/v\d+\.\d+\.\d+\/cluvino\.js$/);
  expect(info.integrity).toMatch(/^sha384-/);
  const r = await request.get(`${CDN}${info.arquivo}`);
  expect(r.status()).toBe(200);
  expect(r.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
  expect(r.headers()["access-control-allow-origin"]).toBe("*");
  const { createHash } = await import("node:crypto");
  expect(`sha384-${createHash("sha384").update(await r.body()).digest("base64")}`).toBe(info.integrity);
  expect((await request.get(`${CDN}/v1/cluvino.js`)).headers()["cache-control"]).toBe("public, max-age=300");
  expect((await request.get(`${CDN}/SHA256SUMS`)).status()).toBe(404);
});

test("SRI: o widget carrega com o integrity certo e é recusado com um integrity adulterado", async ({ page }) => {
  await page.goto(`${LOJA}/sri.html`);
  await expect(page.locator("#estado")).toHaveText("carregou");
  await expect(page.locator("cluvino-widget .cluvino-caixa")).toBeVisible();
  await page.goto(`${LOJA}/sri.html?adulterado`);
  await expect(page.locator("#estado")).toHaveText("recusado");
  await expect(page.locator("cluvino-widget")).toHaveCount(0);
});

test("uma página com CSS agressivo não afeta o Cluvino", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`${LOJA}/css-agressivo.html`);
  const caixa = page.locator("cluvino-widget .cluvino-caixa");
  await expect(caixa).toBeVisible();
  const svg = page.locator("cluvino-widget svg.cluvino");
  await expect(svg).toBeVisible();
  // continua no canto de baixo à direita, do tamanho certo, sem giro, filtro nem transparência vindos da página
  const b = (await caixa.boundingBox())!;
  expect(b.width).toBeGreaterThan(60);
  expect(b.x + b.width).toBeGreaterThan(1280 - 80);
  expect(b.y + b.height).toBeGreaterThan(800 - 80);
  const estilo = await svg.evaluate((el) => { const s = getComputedStyle(el); return { filter: s.filter, opacity: s.opacity, display: s.display }; });
  expect(estilo).toEqual({ filter: "none", opacity: "1", display: "block" });
  const host = await page.locator("cluvino-widget").evaluate((el) => { const s = getComputedStyle(el); return { display: s.display, visibility: s.visibility, opacity: s.opacity }; });
  expect(host).toEqual({ display: "block", visibility: "visible", opacity: "1" });
  // e reage normalmente
  await page.evaluate(() => (window as unknown as { cluvino: (...a: string[]) => void }).cluvino("evento", "compra"));
  await expect(svg).toHaveAttribute("data-humor", "pulando");
});
