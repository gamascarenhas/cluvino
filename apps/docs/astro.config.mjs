// Documentação (docs.cluvino.com): Astro Starlight, com busca, modo escuro e o Cluvino animado nas páginas.
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import starlight from "@astrojs/starlight";

const exigir = (nome) => {
  const v = process.env[nome];
  if (!v) throw new Error(`[docs] falta a variável ${nome}`);
  return v;
};
const urlDocs = exigir("URL_DOCS");
const cssNucleo = fileURLToPath(new URL("../../packages/nucleo/src/cluvino.css", import.meta.url));

export default defineConfig({
  site: urlDocs,
  devToolbar: { enabled: false },
  server: { host: true, port: 4321 },
  integrations: [
    starlight({
      title: "Cluvino",
      description: "Documentação do Cluvino: instalação, detecção, comandos e personalização.",
      defaultLocale: "root",
      locales: { root: { label: "Português", lang: "pt-BR" } },
      customCss: ["@cluvino/ui/ui.css", "@cluvino/nucleo/cluvino.css", "./src/estilo.css"],
      // favicons copiados de assets/favicons/docs (npm run favicons)
      favicon: "/favicon.svg",
      head: [
        { tag: "link", attrs: { rel: "icon", href: "/favicon.ico", sizes: "48x48" } },
        { tag: "link", attrs: { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" } },
        { tag: "link", attrs: { rel: "apple-touch-icon", href: "/apple-touch-icon.png" } },
        { tag: "link", attrs: { rel: "manifest", href: "/site.webmanifest" } },
        { tag: "meta", attrs: { name: "theme-color", content: "#1FBF8F" } },
      ],
      social: [],
      sidebar: [
        { label: "Começando", items: ["index", "instalacao", "plataformas"] },
        { label: "Como ele percebe o que acontece", items: ["deteccao/camadas", "deteccao/datalayer", "deteccao/assistente"] },
        { label: "Eventos e regras", items: ["eventos/eventos", "eventos/regras", "eventos/atributos", "eventos/modo-de-teste"] },
        { label: "Comandos", items: ["comandos"] },
        { label: "Personalização", items: ["personalizacao/formas-e-cores", "personalizacao/chapeus", "personalizacao/humores", "personalizacao/posicao", "personalizacao/cochilo-e-passeio"] },
        { label: "Para desenvolvedores", items: ["dev/configsite", "dev/rota-publica", "dev/componente-react", "dev/registrar", "dev/csp"] },
        { label: "Privacidade e desempenho", items: ["privacidade"] },
        { label: "Perguntas frequentes", items: ["perguntas"] },
      ],
    }),
    react(),
  ],
  vite: {
    define: {
      __APP__: JSON.stringify(exigir("URL_APP")),
      __CDN__: JSON.stringify(exigir("URL_CDN")),
      __API__: JSON.stringify(exigir("URL_API")),
    },
    // o contêiner dos testes monta o node_modules só para leitura
    cacheDir: "/tmp/vite-docs",
    plugins: [{
      // o núcleo importa o CSS como texto; no Vite isso é o "?raw"
      name: "css-do-nucleo-como-texto",
      enforce: "pre",
      resolveId: (fonte, importador) => (fonte === "./cluvino.css" && importador?.includes("/packages/nucleo/src/") ? `${cssNucleo}?raw` : null),
    }],
    server: {
      // POR QUE: o Vite recusa nomes de host desconhecidos (contra DNS rebinding no servidor de desenvolvimento)
      allowedHosts: [new URL(urlDocs).hostname],
      hmr: { protocol: "wss", host: new URL(urlDocs).hostname, clientPort: 443 },
      watch: { usePolling: true, interval: 300 },
    },
  },
});
