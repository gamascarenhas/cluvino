import { defineConfig } from "@playwright/test";

/* Testes visuais das animações.
   PASTA_VISUAL: pasta com o exemplo-loja.html e o v1/<prefixo>.js a comparar.
   Na fase 1 é o build do zip original; da fase 2 em diante, o dist do apps/widget. */
const pasta = process.env.PASTA_VISUAL ?? "_original/mascote-app/dist";
const porta = 4173;

export default defineConfig({
  testDir: "visual",
  // As capturas da linha de base ficam com nomes fixos, sem sufixo de sistema ou navegador.
  snapshotPathTemplate: "{testDir}/base/{arg}{ext}",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  expect: { toHaveScreenshot: { maxDiffPixels: 0, animations: "allow", caret: "hide", scale: "css" } },
  use: { baseURL: `http://127.0.0.1:${porta}`, deviceScaleFactor: 1, browserName: "chromium" },
  projects: [
    { name: "computador", use: { viewport: { width: 1280, height: 800 } } },
    { name: "celular", use: { viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: `node testes/servidor-estatico.mjs ${pasta} ${porta}`,
    cwd: "..",
    url: `http://127.0.0.1:${porta}/exemplo-loja.html`,
    reuseExistingServer: false,
  },
});
