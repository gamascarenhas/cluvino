/* Página 404 de cada aplicação: o mesmo cabeçalho, o personagem e a cor da aplicação dando voltas no "404",
   e a API e o CDN respondendo curto para quem não é navegador. */
import { expect, test, type Page } from "@playwright/test";
import { contaPronta } from "../api/ajuda";

const u = (n: string) => process.env[n]!;
const SITE = u("URL_SITE"), APP = u("URL_APP"), DOCS = u("URL_DOCS"), API = u("URL_API"), CDN = u("URL_CDN");

/** Confere a 404 aberta na página: título, cor, logo da aplicação no topo e o personagem andando. */
async function conferir(page: Page, aplicacao: string, cor: string) {
  await expect(page.getByRole("heading", { level: 1, name: "Página não encontrada" })).toBeVisible();
  await expect(page.locator(".cv-erro404")).toHaveClass(new RegExp(`cv-cor-${cor}`));
  await expect(page.locator(`.cv-logo[data-aplicacao="${aplicacao}"]`).first()).toBeVisible();
  const andarilho = page.locator(".cv-erro404-andarilho");
  const lugar = () => andarilho.evaluate((e) => getComputedStyle(e).offsetDistance);
  const antes = await lugar();
  await expect.poll(lugar).not.toBe(antes);
}

for (const [aplicacao, cor, endereco] of [["site", "coral", SITE], ["docs", "verde", DOCS], ["api", "roxo", API], ["cdn", "amarelo", CDN]] as const) {
  test(`404 do ${aplicacao}`, async ({ page }) => {
    const r = await page.goto(`${endereco}/nao-existe-mesmo/`);
    expect(r?.status()).toBe(404);
    await conferir(page, aplicacao, cor);
  });
}

test("404 do app, com o topo do app", async ({ browser }) => {
  const { ctx } = await contaPronta();
  const page = await (await browser.newContext({ storageState: await ctx.storageState(), ignoreHTTPSErrors: true })).newPage();
  await page.goto(`${APP}/nao-existe-mesmo`);
  await conferir(page, "app", "azul");
  await expect(page.getByRole("link", { name: "Meus sites", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Voltar para meus sites" }).click();
  await expect(page.getByRole("heading", { name: "Meus sites" })).toBeVisible();
});

test("API e CDN: quem não é navegador recebe a resposta curta", async ({ request }) => {
  const api = await request.get(`${API}/nao-existe`, { headers: { Accept: "application/json" } });
  expect(api.status()).toBe(404);
  expect(await api.json()).toEqual({ erro: "Não encontrado." });
  const cdn = await request.get(`${CDN}/nao-existe.js`, { headers: { Accept: "*/*" } });
  expect(cdn.status()).toBe(404);
  expect(cdn.headers()["content-type"]).toContain("text/plain");
});
