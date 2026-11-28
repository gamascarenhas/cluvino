/* Plugin de WordPress (seção 9): instala o zip pela tela de envio, configura o ID e confere o script na página.
   Só roda com o perfil wordpress:
     docker compose --profile wordpress up -d --wait mysql wordpress && docker compose --profile wordpress run --rm wpcli
     docker compose run --rm -e WORDPRESS_URL=http://wordpress testes npx playwright test -c testes/playwright.config.ts --project wordpress */
import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

const WP = process.env.WORDPRESS_URL;
const CDN = process.env.URL_CDN!;
test.skip(!WP, "sem WORDPRESS_URL: o perfil wordpress não está no ar");
test.describe.configure({ mode: "serial" });

async function entrar(page: Page) {
  await page.goto(`${WP}/wp-login.php`);
  await page.fill("#user_login", "admin");
  await page.fill("#user_pass", "desenvolvimento-admin");
  await page.click("#wp-submit");
  await expect(page).toHaveURL(/wp-admin/);
}

test("instala o plugin pelo zip e ativa", async ({ page }) => {
  execFileSync("node", ["apps/wordpress/scripts/zip.mjs", "/tmp/cluvino.zip"]);
  await entrar(page);
  // de uma execução anterior: desativa e apaga o ID, para começar do zero
  await page.goto(`${WP}/wp-admin/plugins.php`);
  if (await page.locator('tr[data-slug="cluvino"] .deactivate a').count()) await page.click('tr[data-slug="cluvino"] .deactivate a');
  await page.goto(`${WP}/wp-admin/plugin-install.php?tab=upload`);
  await page.setInputFiles("#pluginzip", "/tmp/cluvino.zip");
  await page.click("#install-plugin-submit");
  // já instalado: o WordPress oferece trocar pelo zip enviado
  const trocar = page.locator("a.update-from-upload-overwrite");
  await expect(trocar.or(page.locator("a.button-primary", { hasText: /Activate|Ativar/ })).first()).toBeVisible();
  if (await trocar.count()) await trocar.click();
  await page.locator("a.button-primary", { hasText: /Activate|Ativar/ }).click();
  await expect(page.locator('tr[data-slug="cluvino"].active')).toHaveCount(1);
  // sem ID salvo de antes
  await page.goto(`${WP}/wp-admin/options-general.php?page=cluvino`);
  await page.fill("#cluvino_site_id", "");
  await page.click("#submit");
});

test("sem ID, o script não entra na página", async ({ page }) => {
  await page.goto(WP!);
  await expect(page.locator(`script[src*="/v1/cluvino.js"]`)).toHaveCount(0);
});

test("a tela de ajustes recusa ID inválido e salva o válido", async ({ page }) => {
  await entrar(page);
  await page.goto(`${WP}/wp-admin/options-general.php?page=cluvino`);
  await page.fill("#cluvino_site_id", '"><script>alert(1)</script>');
  await page.click("#submit");
  await expect(page.getByText("O ID do site tem 8 letras e números")).toBeVisible();
  await expect(page.locator("#cluvino_site_id")).toHaveValue("");
  await page.fill("#cluvino_site_id", "K7M2QX9A");
  await page.click("#submit");
  await expect(page.locator("#cluvino_site_id")).toHaveValue("k7m2qx9a");
});

test("com ID, o script entra em todas as páginas, async e com o ID escapado", async ({ page }) => {
  for (const caminho of ["/", "/?p=1"]) {
    await page.goto(`${WP}${caminho}`);
    const s = page.locator(`script[src="${CDN}/v1/cluvino.js"]`);
    await expect(s).toHaveCount(1);
    await expect(s).toHaveAttribute("data-site", "k7m2qx9a");
    expect(await s.evaluate((e) => (e as HTMLScriptElement).async)).toBe(true);
    // a fila vem antes do script
    expect(await page.content()).toMatch(/window\.cluvino=window\.cluvino\|\|function/);
  }
});

test("salvar sem nonce ou sem login é recusado", async ({ page, request }) => {
  // sem login: o formulário do WordPress manda para o login
  const semLogin = await request.post(`${WP}/wp-admin/options.php`, { form: { option_page: "cluvino", action: "update", cluvino_site_id: "aaaaaaaa" }, maxRedirects: 0 });
  expect([302, 403]).toContain(semLogin.status());
  // logado, mas sem o nonce do formulário
  await entrar(page);
  const semNonce = await page.request.post(`${WP}/wp-admin/options.php`, { form: { option_page: "cluvino", action: "update", cluvino_site_id: "bbbbbbbb" } });
  expect(semNonce.status()).toBe(403);
  await page.goto(`${WP}/wp-admin/options-general.php?page=cluvino`);
  await expect(page.locator("#cluvino_site_id")).toHaveValue("k7m2qx9a");
});
