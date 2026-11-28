import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const exigir = (nome: string) => {
  const v = process.env[nome];
  if (!v) throw new Error(`[app] falta a variável ${nome}`);
  return v;
};
const urlApp = new URL(exigir("URL_APP"));
const cssNucleo = fileURLToPath(new URL("../../packages/nucleo/src/cluvino.css", import.meta.url));

export default defineConfig({
  // JSX pelo esbuild do próprio Vite: sem o plugin do React, uma dependência a menos.
  esbuild: { jsx: "automatic" },
  define: {
    __API__: JSON.stringify(exigir("URL_API")),
    __CDN__: JSON.stringify(exigir("URL_CDN")),
    __DOCS__: JSON.stringify(exigir("URL_DOCS")),
  },
  plugins: [
    {
      // o núcleo importa o CSS como texto (no widget, pelo loader "text" do esbuild); no Vite isso é o "?raw"
      name: "css-do-nucleo-como-texto",
      enforce: "pre",
      resolveId: (fonte, importador) =>
        fonte === "./cluvino.css" && importador?.includes("/packages/nucleo/src/") ? `${cssNucleo}?raw` : null,
    },
  ],
  cacheDir: "/tmp/vite",
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
    // POR QUE: o Vite recusa nomes de host desconhecidos (contra DNS rebinding no servidor de desenvolvimento).
    allowedHosts: [urlApp.hostname],
    hmr: { protocol: "wss", host: urlApp.hostname, clientPort: 443 },
    // a observação nativa falha em pastas montadas no Windows
    watch: { usePolling: true, interval: 300 },
  },
});
