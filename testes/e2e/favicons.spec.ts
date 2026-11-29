/* Favicons de assets/favicons em cada domínio (npm run favicons), em dev; os mesmos arquivos vão para produção. */
import { expect, test } from "@playwright/test";

const u = (n: string) => process.env[n]!;
const DOMINIOS = { site: u("URL_SITE"), app: u("URL_APP"), docs: u("URL_DOCS"), api: u("URL_API"), cdn: u("URL_CDN") };
const COR: Record<string, string> = { site: "#FF6B47", app: "#1E90E6", docs: "#1FBF8F" };
const ARQUIVOS: [string, RegExp][] = [
  ["/favicon.ico", /^image\/(x-icon|vnd\.microsoft\.icon)\b/],
  ["/favicon.svg", /^image\/svg\+xml\b/],
  ["/apple-touch-icon.png", /^image\/png\b/],
];

for (const [nome, url] of Object.entries(DOMINIOS)) {
  test(`favicons em ${nome}`, async ({ request }) => {
    for (const [arquivo, tipo] of ARQUIVOS) {
      const r = await request.get(url + arquivo);
      expect(r.status(), `${nome}${arquivo}`).toBe(200);
      expect(r.headers()["content-type"], `${nome}${arquivo}`).toMatch(tipo);
      expect((await r.body()).length, `${nome}${arquivo}`).toBeGreaterThan(100);
      if (nome === "api" || nome === "cdn") expect(r.headers()["cache-control"]).toBe("public, max-age=86400");
    }
  });
}

for (const nome of ["site", "app", "docs"] as const) {
  test(`tags de favicon e manifesto no head: ${nome}`, async ({ page, request }) => {
    await page.goto(DOMINIOS[nome]);
    const head = page.locator("head");
    await expect(head.locator('link[rel="icon"][href="/favicon.ico"][sizes="48x48"]')).toHaveCount(1);
    await expect(head.locator('link[rel="icon"][href="/favicon.svg"][type="image/svg+xml"]')).toHaveCount(1);
    await expect(head.locator('link[rel="apple-touch-icon"][href="/apple-touch-icon.png"]')).toHaveCount(1);
    await expect(head.locator('link[rel="manifest"][href="/site.webmanifest"]')).toHaveCount(1);
    await expect(head.locator('meta[name="theme-color"]')).toHaveAttribute("content", COR[nome]);
    const m = await (await request.get(`${DOMINIOS[nome]}/site.webmanifest`)).json();
    expect(m.theme_color).toBe(COR[nome]);
    expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(["192x192", "512x512"]);
    for (const i of m.icons) expect((await request.get(DOMINIOS[nome] + i.src)).status()).toBe(200);
  });
}
