/* Capturas de cada tela no celular e no computador, nos temas claro e escuro, para revisão visual.
   docker compose run --rm testes npx playwright test -c testes/playwright.config.ts --project capturas
   As imagens ficam em test-results/capturas/. TELAS=site,docs filtra. */
import { test } from "@playwright/test";
import { APP, contaPronta } from "../api/ajuda";

const SITE = process.env.URL_SITE!, DOCS = process.env.URL_DOCS!;
const TELAS: Record<string, { url: string; logado?: boolean }> = {
  "site-inicio": { url: `${SITE}/` },
  "site-precos": { url: `${SITE}/precos/` },
  "docs-inicio": { url: `${DOCS}/` },
  "docs-instalacao": { url: `${DOCS}/instalacao/` },
  "app-entrar": { url: `${APP}/entrar` },
  "app-sites": { url: `${APP}/`, logado: true },
  "app-conta": { url: `${APP}/conta`, logado: true },
};
const filtro = process.env.TELAS?.split(",");
const VISTAS = [{ nome: "computador", width: 1280, height: 800 }, { nome: "celular", width: 390, height: 844 }];

let estado: Awaited<ReturnType<Awaited<ReturnType<typeof contaPronta>>["ctx"]["storageState"]>> | undefined;

for (const [nome, tela] of Object.entries(TELAS)) {
  if (filtro && !filtro.some((f) => nome.startsWith(f))) continue;
  test(nome, async ({ browser }) => {
    if (tela.logado && !estado) { const { ctx } = await contaPronta(); estado = await ctx.storageState(); await ctx.dispose(); }
    for (const vista of VISTAS) for (const tema of ["light", "dark"] as const) {
      const ctx = await browser.newContext({ viewport: vista, colorScheme: tema, ignoreHTTPSErrors: true, storageState: tela.logado ? estado : undefined });
      const page = await ctx.newPage();
      await page.goto(tela.url, { waitUntil: "networkidle" });
      await page.screenshot({ path: `test-results/capturas/${nome}-${vista.nome}-${tema}.png`, fullPage: vista.nome === "celular" ? false : true });
      await ctx.close();
    }
  });
}
