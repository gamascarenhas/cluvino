/* Documentação (fase 8): páginas, busca (Pagefind, no build de produção), botão de copiar e 390 px. */
import { expect, test } from "@playwright/test";
import { conferirTela } from "./tela";

const DOCS = "http://127.0.0.1:4174";
const PAGINAS = ["/", "/instalacao/", "/plataformas/", "/deteccao/camadas/", "/deteccao/datalayer/", "/eventos/regras/", "/comandos/", "/personalizacao/humores/", "/dev/configsite/", "/privacidade/"];

test("a busca encontra as páginas", async ({ page }) => {
  await page.goto(DOCS);
  await page.getByRole("button", { name: /Pesquisar|Buscar|Search/i }).first().click();
  const campo = page.getByRole("dialog", { name: "Pesquisar" }).getByRole("textbox", { name: "Pesquisar" });
  await campo.fill("view_search_results");
  await expect(page.locator(".pagefind-ui__result-link").first()).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".pagefind-ui__results")).toContainText("detectado sozinho");
});

test("páginas com título, navegação e Cluvino animado ao lado do texto", async ({ page }) => {
  for (const c of PAGINAS) {
    const r = await page.goto(`${DOCS}${c}`);
    expect(r?.status(), c).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    expect(await page.title()).toMatch(/Cluvino/);
  }
  await page.goto(`${DOCS}/personalizacao/humores/`);
  await page.locator(".cluvino-ao-lado").scrollIntoViewIfNeeded();
  await expect(page.locator(".cluvino-ao-lado svg.cluvino")).toHaveCount(13);
  await expect(page.locator(".cluvino-ao-lado svg.cluvino").first()).toBeVisible();
});

test("exemplos de código com botão de copiar", async ({ page }) => {
  await page.goto(`${DOCS}/instalacao/`);
  await expect(page.locator(".expressive-code .copy button").first()).toBeAttached();
});

test("a docs de desenvolvimento responde pelo domínio", async ({ request }) => {
  const r = await request.get(process.env.URL_DOCS!);
  expect(r.status()).toBe(200);
  expect(await r.text()).toContain("O que é o Cluvino");
});

test.describe("celular de 390 px", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("a docs não rola para o lado e nada quebra em duas linhas", async ({ page }) => {
    for (const c of PAGINAS) {
      await page.goto(`${DOCS}${c}`);
      await conferirTela(page, c);
    }
  });
});
