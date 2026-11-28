/* Contra o compose de produção (docker-compose.prod.yml): a CSP aplicada não quebra o site, a docs nem o app.
   Roda com PROD=1, num contêiner ligado à rede de produção (veja o README, "Conferir a produção"). */
import { expect, test } from "@playwright/test";

test.skip(!process.env.PROD, "só contra o compose de produção");
const u = (n: string) => process.env[n]!;

for (const nome of ["URL_SITE", "URL_DOCS", "URL_APP"]) {
  test(`sem violação de CSP: ${nome}`, async ({ page }) => {
    const violacoes: string[] = [];
    page.on("console", (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) violacoes.push(m.text().slice(0, 200)); });
    page.on("pageerror", (e) => violacoes.push(e.message));
    const r = await page.goto(u(nome));
    expect(r?.headers()["content-security-policy"]).toBeTruthy();
    await page.waitForLoadState("networkidle");
    if (nome === "URL_SITE") {
      await page.locator(".demo").scrollIntoViewIfNeeded();
      await expect(page.locator("astro-island", { has: page.locator(".demo") })).not.toHaveAttribute("ssr");
      await expect(page.locator("cluvino-widget .cluvino-caixa")).toBeVisible();
    }
    if (nome === "URL_DOCS") {
      await page.getByRole("button", { name: "Pesquisar" }).first().click();
      await page.getByRole("dialog", { name: "Pesquisar" }).getByRole("textbox", { name: "Pesquisar" }).fill("dataLayer");
      await expect(page.locator(".pagefind-ui__result-link").first()).toBeVisible({ timeout: 15_000 });
    }
    if (nome === "URL_APP") await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
    expect(violacoes).toEqual([]);
  });
}
