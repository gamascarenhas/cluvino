/* Site institucional (fase 7): páginas, SEO, demonstração, widget de demonstração no canto e 390 px. */
import { expect, test, type Page } from "@playwright/test";
import { conferirTela } from "./tela";

const SITE = process.env.URL_SITE!, APP = process.env.URL_APP!;
const PAGINAS = ["/", "/precos/", "/termos/", "/privacidade/"];

/** Espera a ilha do Astro hidratar (ela perde o atributo ssr). */
const hidratada = (page: Page, seletor: string) => expect(page.locator("astro-island", { has: page.locator(seletor) })).not.toHaveAttribute("ssr");

test("página inicial: chamada, botão para o app e demonstração que reage", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.goto(SITE);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Criar meu Cluvino" }).first()).toHaveAttribute("href", `${APP}/criar-conta`);
  const demo = page.locator(".demo-palco svg.cluvino");
  await demo.scrollIntoViewIfNeeded();
  await hidratada(page, ".demo");
  await page.getByRole("group", { name: "Eventos da loja" }).getByRole("button", { name: "Erro" }).click();
  await expect(demo).toHaveAttribute("data-humor", "triste");
  await page.getByRole("button", { name: "Busca sem resultado" }).click();
  await expect(demo).toHaveAttribute("data-humor", "confuso");
  expect(erros).toEqual([]);
});

test("o widget de demonstração aparece no canto, carregado do CDN pelo ID", async ({ page }) => {
  await page.goto(SITE);
  const canto = page.locator("cluvino-widget .cluvino-caixa");
  await expect(canto).toBeVisible();
  const src = await page.locator('script[data-site]').getAttribute("src");
  expect(src).toMatch(/\/v1\/cluvino\.js$/);
  // a demonstração faz o do canto reagir junto
  await page.locator(".demo").scrollIntoViewIfNeeded();
  await hidratada(page, ".demo");
  await page.getByRole("button", { name: "Compra" }).click();
  await expect(page.locator("cluvino-widget svg.cluvino")).toHaveAttribute("data-humor", "pulando");
});

for (const caminho of PAGINAS) {
  test(`SEO em ${caminho}: título, descrição, Open Graph e canônico`, async ({ page }) => {
    const r = await page.goto(`${SITE}${caminho}`);
    expect(r?.status()).toBe(200);
    expect(await page.title()).toMatch(/Cluvino/);
    expect(await page.locator('meta[name="description"]').getAttribute("content")).toBeTruthy();
    expect(await page.locator('meta[property="og:title"]').getAttribute("content")).toMatch(/Cluvino/);
    expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toMatch(new RegExp(`${caminho.replace(/\//g, "\/")}$`));
  });
}

test("security.txt com contato de segurança", async ({ request }) => {
  const r = await request.get(`${SITE}/.well-known/security.txt`);
  expect(r.status()).toBe(200);
  const t = await r.text();
  expect(t).toMatch(/^Contact: mailto:/m);
  expect(t).toMatch(/^Expires: /m);
});

test.describe("celular de 390 px", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("o site não rola para o lado e nada quebra em duas linhas", async ({ page }) => {
    for (const c of PAGINAS) {
      await page.goto(`${SITE}${c}`);
      await conferirTela(page, c);
    }
  });
});
