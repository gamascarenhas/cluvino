import { defineConfig } from "@playwright/test";

/* Dois grupos de teste:
   - visual (projetos "computador" e "celular"): as animações, contra um servidor estático local.
     PASTA_VISUAL: pasta com o exemplo-loja.html e o v1/<prefixo>.js a comparar.
     Padrão: o dist do apps/widget. A linha de base foi gravada com o build do zip original (fase 1).
   - e2e: tudo rodando no Docker, pelos domínios .localhost (docker compose run --rm testes).
     O certificado é da CA local do nginx (infra/nginx/entrada.sh); o Playwright usa ignoreHTTPSErrors (veja o README). */
const pasta = process.env.PASTA_VISUAL ?? "apps/widget/dist";
const porta = 4173;
/** a docs de produção, servida localmente (exportada para os testes) */
export const PORTA_DOCS = 4174;
const visual = { testDir: "visual", use: { baseURL: `http://127.0.0.1:${porta}` } };

export default defineConfig({
  // As capturas da linha de base ficam com nomes fixos, sem sufixo de sistema ou navegador.
  snapshotPathTemplate: "{testDir}/base/{arg}{ext}",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  expect: { toHaveScreenshot: { maxDiffPixels: 0, animations: "allow", caret: "hide", scale: "css" } },
  use: { deviceScaleFactor: 1, browserName: "chromium" },
  projects: [
    { name: "computador", ...visual, use: { ...visual.use, viewport: { width: 1280, height: 800 } } },
    { name: "celular", ...visual, use: { ...visual.use, viewport: { width: 390, height: 844 } } },
    // capturas de cada tela para revisão visual (não confere nada)
    { name: "capturas", testDir: "capturas", use: { ignoreHTTPSErrors: true, launchOptions: { args: ["--host-resolver-rules=MAP *.localhost proxy, MAP localhost proxy, MAP cluvino.localhost proxy"] } } },
    // API: contas, sessões, sites e rota pública, contra o ambiente do Docker
    { name: "api", testDir: "api" },
    // produção: só com PROD=1, contra o docker-compose.prod.yml
    { name: "prod", testDir: "prod", use: { ignoreHTTPSErrors: true, launchOptions: { args: ["--host-resolver-rules=MAP *.localhost web, MAP cluvino.localhost web"] } } },
    // plugin de WordPress: só com o perfil wordpress no ar (WORDPRESS_URL)
    { name: "wordpress", testDir: "wordpress", use: { viewport: { width: 1280, height: 900 } } },
    {
      name: "e2e",
      testDir: "e2e",
      use: {
        ignoreHTTPSErrors: true,
        viewport: { width: 1280, height: 800 },
        // O Chromium manda todo *.localhost para 127.0.0.1 sem perguntar ao DNS. Dentro do Docker,
        // esses nomes precisam ir para o nginx (o serviço "proxy").
        launchOptions: { args: ["--host-resolver-rules=MAP *.localhost proxy, MAP localhost proxy, MAP cluvino.localhost proxy"] },
      },
    },
  ],
  webServer: [
    {
      command: `node testes/servidor-estatico.mjs ${pasta} ${porta}`,
      cwd: "..",
      url: `http://127.0.0.1:${porta}/exemplo-loja.html`,
      reuseExistingServer: false,
    },
    {
      // a busca da docs (Pagefind) só existe no build de produção: o serviço docs faz o build ao subir,
      // e os testes da docs rodam contra ele
      command: `node testes/servidor-estatico.mjs apps/docs/dist ${PORTA_DOCS}`,
      cwd: "..",
      url: `http://127.0.0.1:${PORTA_DOCS}/`,
      reuseExistingServer: false,
    },
  ],
});
