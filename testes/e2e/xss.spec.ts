/* S11: configuração maliciosa (<script>, javascript:, onerror=, CSS malicioso) não executa nada no widget nem no app. */
import { expect, test, type Page } from "@playwright/test";
import { APP, contaPronta } from "../api/ajuda";

const LOJA = process.env.URL_LOJA!;
const XSS = "<img src=x onerror=window.__xss=1><script>window.__xss=2</script>";

const MALICIOSA = {
  personagem: { forma: XSS, cor: "red;}</style><img src=x onerror=window.__xss=3>", chapeu: "coroa", corChapeu: "url(javascript:window.__xss=4)", corDetalheChapeu: "expression(window.__xss=5)" },
  comportamento: { humor: XSS },
  clique: { acao: "link", link: "javascript:window.__xss=6" },
  eventos: { [XSS]: { humor: "feliz" }, compra: { humor: XSS } },
  deteccao: { regras: [{ gatilho: { tipo: "aparece", seletor: "img[src=x]{}</style><script>window.__xss=7</script>" }, evento: "erro" }, { gatilho: { tipo: "endereco", valor: XSS }, evento: XSS }] },
};

/** Nada executou: nenhum alerta, nenhuma marca, nenhum elemento com onerror. */
async function nadaExecutou(page: Page, dialogos: string[]) {
  await page.waitForTimeout(800);
  expect(dialogos).toEqual([]);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  const comOnerror = await page.evaluate(() => {
    const todos = [...document.querySelectorAll("*")];
    const sombra = [...document.querySelectorAll("cluvino-widget")].flatMap((h) => [...(h.shadowRoot?.querySelectorAll("*") ?? [])]);
    return [...todos, ...sombra].filter((e) => [...e.attributes].some((a) => /^on/i.test(a.name)) && !/^(BUTTON)$/.test(e.tagName)).map((e) => e.outerHTML.slice(0, 80));
  });
  expect(comOnerror.filter((h) => /onerror|__xss/.test(h))).toEqual([]);
}

test("configuração maliciosa não executa nada no widget", async ({ page }) => {
  const { ctx } = await contaPronta();
  const s = await (await ctx.post("/api/sites", { data: { nome: XSS, dominio: new URL(LOJA).hostname, config: MALICIOSA } })).json();
  const dialogos: string[] = [];
  page.on("dialog", (d) => { dialogos.push(d.message()); void d.dismiss(); });
  await page.goto(`${LOJA}/pelo-id.html?site=${s.id}`);
  await expect(page.locator("cluvino-widget .cluvino-caixa")).toBeVisible();
  // o clique não abre javascript: (o link foi descartado)
  const popup = page.waitForEvent("popup", { timeout: 1500 }).catch(() => null);
  await page.locator("cluvino-widget .cluvino-caixa").click();
  expect(await popup).toBeNull();
  await nadaExecutou(page, dialogos);
});

test("configuração e nome maliciosos não executam nada no app", async ({ browser }) => {
  const { ctx } = await contaPronta();
  const s = await (await ctx.post("/api/sites", { data: { nome: XSS, config: MALICIOSA } })).json();
  const page = await (await browser.newContext({ storageState: await ctx.storageState(), ignoreHTTPSErrors: true })).newPage();
  const dialogos: string[] = [];
  page.on("dialog", (d) => { dialogos.push(d.message()); void d.dismiss(); });
  await page.goto(APP);
  // o nome aparece como texto, não como HTML
  await expect(page.locator(".item-site strong").first()).toHaveText(XSS);
  await nadaExecutou(page, dialogos);
  await page.goto(`${APP}/sites/${s.id}`);
  await expect(page.locator(".previa cluvino-widget .cluvino-caixa")).toBeVisible();
  await nadaExecutou(page, dialogos);
  await page.goto(`${APP}/sites/${s.id}/deteccao`);
  await nadaExecutou(page, dialogos);
});
