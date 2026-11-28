// Site institucional (cluvino.com): Astro estático, com o Cluvino animado em ilhas React.
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";

const exigir = (nome) => {
  const v = process.env[nome];
  if (!v) throw new Error(`[site] falta a variável ${nome}`);
  return v;
};
const urlSite = exigir("URL_SITE");
const cssNucleo = fileURLToPath(new URL("../../packages/nucleo/src/cluvino.css", import.meta.url));

export default defineConfig({
  site: urlSite,
  integrations: [react(), sitemap()],
  devToolbar: { enabled: false },
  server: { host: true, port: 4321 },
  vite: {
    define: {
      __APP__: JSON.stringify(exigir("URL_APP")),
      __DOCS__: JSON.stringify(exigir("URL_DOCS")),
      __CDN__: JSON.stringify(exigir("URL_CDN")),
      __API__: JSON.stringify(exigir("URL_API")),
      __SITE_ID__: JSON.stringify(exigir("CLUVINO_SITE_ID")),
    },
    plugins: [{
      // o núcleo importa o CSS como texto; no Vite isso é o "?raw"
      name: "css-do-nucleo-como-texto",
      enforce: "pre",
      resolveId: (fonte, importador) => (fonte === "./cluvino.css" && importador?.includes("/packages/nucleo/src/") ? `${cssNucleo}?raw` : null),
    }],
    server: {
      // POR QUE: o Vite recusa nomes de host desconhecidos (contra DNS rebinding no servidor de desenvolvimento)
      allowedHosts: [new URL(urlSite).hostname],
      hmr: { protocol: "wss", host: new URL(urlSite).hostname, clientPort: 443 },
      watch: { usePolling: true, interval: 300 },
    },
  },
});
