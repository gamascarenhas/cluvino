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

/* S7 e S11: os cabeçalhos de segurança, conferidos contra o build de produção (CSP aplicada, não Report-Only). */
for (const nome of ["URL_SITE", "URL_DOCS", "URL_APP"]) {
  test(`cabeçalhos de produção: ${nome}`, async ({ request }) => {
    const h = (await request.get(u(nome))).headers();
    const csp = h["content-security-policy"];
    expect(csp, "CSP aplicada").toBeTruthy();
    expect(h["content-security-policy-report-only"]).toBeUndefined();
    const scriptSrc = csp.split(";").map((s) => s.trim()).find((s) => s.startsWith("script-src"))!;
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
    if (nome !== "URL_APP") expect(scriptSrc).toMatch(/'sha256-[A-Za-z0-9+/=]+'/);
    for (const d of ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'none'"]) expect(csp).toContain(d);
    expect(h["strict-transport-security"]).toBe("max-age=63072000; includeSubDomains; preload");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["permissions-policy"]).toBe("camera=(), microphone=(), geolocation=(), payment=()");
    expect(h["server"] ?? "", "sem versão").not.toMatch(/[0-9]/);
    if (nome === "URL_APP") {
      expect(h["cross-origin-opener-policy"]).toBe("same-origin");
      expect(csp).toContain("report-to csp");
    }
  });
}

test("produção: CDN com os cabeçalhos do widget e o arquivo de hashes escondido", async ({ request }) => {
  const r = await request.get(`${u("URL_CDN")}/v1/cluvino.js`);
  expect(r.headers()["content-type"]).toBe("text/javascript; charset=utf-8");
  expect(r.headers()["x-content-type-options"]).toBe("nosniff");
  expect(r.headers()["cross-origin-resource-policy"]).toBe("cross-origin");
  expect((await request.get(`${u("URL_SITE")}/_csp-scripts.txt`)).status()).toBe(404);
});

test("produção: resposta de erro (404) também leva os cabeçalhos de segurança", async ({ request }) => {
  for (const nome of ["URL_SITE", "URL_DOCS", "URL_CDN"]) {
    const r = await request.get(`${u(nome)}/nao-existe-${Date.now()}`);
    expect(r.status()).toBe(404);
    const h = r.headers();
    expect(h["strict-transport-security"], nome).toBe("max-age=63072000; includeSubDomains; preload");
    expect(h["x-content-type-options"], nome).toBe("nosniff");
    if (nome !== "URL_CDN") expect(h["content-security-policy"], nome).toContain("frame-ancestors 'none'");
    expect(h["server"] ?? "", nome).not.toMatch(/[0-9]/);
  }
});
