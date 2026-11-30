/* Detecção no widget (seção 9 e 14): as 4 camadas, os limites, o modo de teste e o isolamento de erros.
   Os eventos são conferidos pelo registro do modo de teste (#cluvino-teste) e pelo humor do Cluvino. */
import { expect, test, type Page } from "@playwright/test";
import { APP, contaPronta } from "../api/ajuda";

const LOJA = process.env.URL_LOJA!;

/** Eventos detectados, como "compra:dataLayer". */
const eventos = (page: Page) =>
  page.evaluate(() => ((window as unknown as { __cluvinoTeste?: { eventos: { evento: string; camada: string }[] } }).__cluvinoTeste?.eventos ?? []).map((e) => `${e.evento}:${e.camada}`));
const humor = (page: Page) => page.locator("svg.cluvino").first();

async function abrir(page: Page, caminho: string) {
  await page.goto(`${LOJA}/${caminho}`);
  await expect(page.locator("cluvino-widget .cluvino-caixa")).toBeVisible();
}

test("dataLayer: compra que já estava lá e carrinho que entra depois", async ({ page }) => {
  await abrir(page, "datalayer.html?compra#cluvino-teste");
  await expect.poll(() => eventos(page)).toContain("compra:dataLayer");
  await expect(humor(page)).toHaveAttribute("data-humor", "pulando");
  await page.click("#carrinho");
  await expect.poll(() => eventos(page)).toContain("carrinho:dataLayer");
  // gtag("event", ...) também
  await page.click("#checkout");
  await expect.poll(() => eventos(page)).toContain("novidade:dataLayer");
});

test("dataLayer: o push original continua funcionando para o Google", async ({ page }) => {
  await abrir(page, "datalayer.html");
  await page.click("#carrinho");
  await page.click("#compra");
  const r = await page.evaluate(() => {
    const w = window as unknown as { __googleViu: { event?: string }[]; dataLayer: unknown[] };
    const retorno = w.dataLayer.push({ event: "teste_google" });
    return { viu: w.__googleViu.map((e) => e.event), tamanho: w.dataLayer.length, retorno };
  });
  expect(r.viu).toEqual(["add_to_cart", "purchase", "teste_google"]);
  expect(r.tamanho).toBe(3);
  expect(r.retorno).toBe(3);
});

test("dataLayer: busca sem resultados dispara, busca com resultados não", async ({ page }) => {
  await abrir(page, "datalayer.html#cluvino-teste");
  await page.click("#busca-cheia");
  await page.waitForTimeout(300);
  expect(await eventos(page)).not.toContain("semResultado:dataLayer");
  await page.click("#busca-vazia");
  await expect.poll(() => eventos(page)).toContain("semResultado:dataLayer");
  await expect(humor(page)).toHaveAttribute("data-humor", "confuso");
});

test("regras: endereço, clique por texto e por seletor, elemento que aparece e tempo", async ({ page }) => {
  await abrir(page, "regras.html#cluvino-teste");
  await page.click("#comprar");
  await expect.poll(() => eventos(page)).toContain("carrinho:regras");
  await page.click("#cupom");
  await expect.poll(() => eventos(page)).toContain("cupom:regras");
  await page.click("#erro");
  await expect.poll(() => eventos(page)).toContain("erro:regras");
  await page.click("#obrigado");
  await expect.poll(() => eventos(page), { timeout: 4000 }).toContain("compra:regras");
  await expect.poll(() => eventos(page), { timeout: 5000 }).toContain("chamar:regras");
});

test("regras: limites de uma vez por página, por visita e sempre", async ({ page }) => {
  await abrir(page, "regras.html#cluvino-teste");
  const conta = async (e: string) => (await eventos(page)).filter((x) => x === e).length;
  for (let i = 0; i < 3; i++) { await page.click("#comprar"); await page.click("#cupom"); await page.click("#finalizar"); }
  await expect.poll(() => conta("cupom:regras")).toBe(3);   // sempre
  expect(await conta("carrinho:regras")).toBe(1);           // uma vez por página
  expect(await conta("novidade:regras")).toBe(1);           // uma vez por visita

  // recarregar: "por página" vale de novo, "por visita" não
  await page.reload();
  await expect(page.locator("cluvino-widget .cluvino-caixa")).toBeVisible();
  await page.click("#comprar");
  await page.click("#finalizar");
  await expect.poll(() => conta("carrinho:regras")).toBe(1);
  await page.waitForTimeout(300);
  expect(await conta("novidade:regras")).toBe(0);
});

test("regras: rolagem até o fim chama o visitante", async ({ page }) => {
  await abrir(page, "regras.html#cluvino-teste");
  await page.mouse.wheel(0, 5000);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => eventos(page)).toContain("chamar:regras");
});

test("atributos: data-cluvino-evento e data-cluvino-ao-aparecer; nome inválido é ignorado", async ({ page }) => {
  await abrir(page, "atributos.html#cluvino-teste");
  await page.click("#cupom");
  await expect.poll(() => eventos(page)).toContain("cupom:atributos");
  await page.click("#invalido");
  await page.click("#mostrar");
  await expect.poll(() => eventos(page)).toContain("erro:atributos");
  expect((await eventos(page)).every((e) => /^(cupom|erro):atributos$/.test(e))).toBe(true);
});

test("cluvino('evento') aparece no modo de teste como chamada da API", async ({ page }) => {
  await abrir(page, "atributos.html#cluvino-teste");
  await page.evaluate(() => { const c = (window as unknown as { cluvino: (...a: string[]) => void }).cluvino; c("evento", "compra"); c("evento", "nao-existe"); c("humor", "<img src=x>"); });
  await expect.poll(() => eventos(page)).toEqual(["compra:api"]);
  await expect(humor(page)).toHaveAttribute("data-humor", "pulando");
});

test("cluvino('config') muda o clique e aceita eventos novos na hora", async ({ page }) => {
  await abrir(page, "atributos.html#cluvino-teste");
  await page.evaluate(() => {
    const c = (window as unknown as { cluvino: (...a: unknown[]) => void }).cluvino;
    c("config", { eventos: { festa: { humor: "pulando" } }, clique: { acao: "link", link: "https://exemplo.com/" } });
    c("evento", "festa");
  });
  await expect.poll(() => eventos(page)).toEqual(["festa:api"]);
  // sem abrir aba de verdade: só registra o window.open
  await page.evaluate(() => { const w = window as unknown as { abriu: string[] }; w.abriu = []; window.open = (u) => { w.abriu.push(String(u)); return null; }; });
  await page.locator("cluvino-widget .cluvino-caixa").click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { abriu: string[] }).abriu)).toEqual(["https://exemplo.com/"]);
});

test("modo de teste: painel com dataLayer, regras ativas e eventos com a camada", async ({ page }) => {
  await abrir(page, "regras.html#cluvino-teste");
  const painel = page.locator("cluvino-teste .painel");
  await expect(painel).toContainText("Modo de teste do Cluvino");
  await expect(painel).toContainText("Não encontrado.");
  await expect(painel).toContainText('clique em "Comprar" → carrinho (uma vez por página)');
  await page.click("#comprar");
  await expect(painel).toContainText("carrinho — regra");

  await abrir(page, "datalayer.html?compra#cluvino-teste");
  await expect(page.locator("cluvino-teste .painel")).toContainText("Encontrado.");
  await expect(page.locator("cluvino-teste .painel")).toContainText("compra — dataLayer");
});

test("sem #cluvino-teste não há painel nem registro", async ({ page }) => {
  await abrir(page, "regras.html");
  await page.waitForTimeout(500);
  await expect(page.locator("cluvino-teste")).toHaveCount(0);
  expect(await page.evaluate(() => "__cluvinoTeste" in window)).toBe(false);
});

test("erro proposital numa camada não afeta as outras nem o site", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await abrir(page, "erro.html#cluvino-teste");
  await page.click("#comprar");
  await expect.poll(() => eventos(page)).toContain("carrinho:regras");
  await page.click("#cupom");
  await expect.poll(() => eventos(page)).toContain("cupom:atributos");
  await page.click("#do-site");
  await expect(page.locator("#resultado")).toHaveText("o site segue funcionando");
  const registro = await page.evaluate(() => (window as unknown as { __cluvinoTeste: { erros: { camada: string }[] } }).__cluvinoTeste.erros.map((e) => e.camada));
  expect(registro).toContain("dataLayer");
  // o seletor inválido ("button[") antes da regra "comprar" fica contido e não a cala
  expect(registro).toContain("regras");
  expect(erros).toEqual([]);
  await expect(page.locator("cluvino-teste .painel")).toContainText("Erros contidos");
});

test("loja instalada pelo ID: compra só pelo dataLayer faz ele comemorar, e Instalar mostra instalado", async ({ page, browser }) => {
  const { ctx } = await contaPronta();
  const site = await (await ctx.post("/api/sites", { data: { nome: "Loja de teste", dominio: new URL(LOJA).hostname, config: { personagem: { forma: "bolha", cor: "verde" } } } })).json();
  await page.goto(`${LOJA}/pelo-id.html?site=${site.id}`);
  await expect(page.locator("cluvino-widget .cluvino-caixa")).toBeVisible();
  await page.click("#compra");
  await expect(humor(page)).toHaveAttribute("data-humor", "pulando");

  const app = await (await browser.newContext({ storageState: await ctx.storageState(), ignoreHTTPSErrors: true })).newPage();
  await app.goto(`${APP}/sites/${site.id}/instalar`);
  await app.getByRole("button", { name: "Verificar instalação" }).click();
  await expect(app.getByText(/^Instalado\./)).toBeVisible();
});
