// Documentação (docs.cluvino.com): Astro Starlight, com busca, modo escuro e o Cluvino animado nas páginas.
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import starlight from "@astrojs/starlight";
import { ExpressiveCodeTheme } from "@astrojs/starlight/expressive-code";
import { temaCodigo } from "@cluvino/ui/codigo/tema-expressive.ts";
import { satteri } from "@astrojs/markdown-satteri";
import { dominios } from "./src/dominios.mjs";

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
  // links do conteúdo apontam para o ambiente atual: .localhost em dev, .com em produção
  markdown: { processor: satteri({ mdastPlugins: [dominios()] }) },
  server: { host: true, port: 4321 },
  integrations: [
    starlight({
      title: "Cluvino",
      description: "Documentação do Cluvino: instalação, detecção, comandos e personalização.",
      defaultLocale: "root",
      locales: { root: { label: "Português", lang: "pt-BR" } },
      customCss: ["./src/ui.css", "@cluvino/nucleo/cluvino.css", "./src/estilo.css"],
      // favicons copiados de assets/favicons/docs (npm run favicons)
      favicon: "/favicon.svg",
      components: { SiteTitle: "./src/sobrescritos/SiteTitle.astro", PageFrame: "./src/sobrescritos/PageFrame.astro", Sidebar: "./src/sobrescritos/Sidebar.astro", ThemeSelect: "./src/sobrescritos/ThemeSelect.astro", PageTitle: "./src/sobrescritos/PageTitle.astro" },
      head: [
        { tag: "link", attrs: { rel: "icon", href: "/favicon.ico", sizes: "48x48" } },
        { tag: "link", attrs: { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" } },
        { tag: "link", attrs: { rel: "apple-touch-icon", href: "/apple-touch-icon.png" } },
        { tag: "link", attrs: { rel: "manifest", href: "/site.webmanifest" } },
        { tag: "meta", attrs: { name: "theme-color", content: "#1FBF8F" } },
      ],
      // Blocos de código iguais nos dois temas, com o realce nas cores dos personagens (tema do @cluvino/ui).
      expressiveCode: {
        themes: [ExpressiveCodeTheme.fromJSONString(JSON.stringify(temaCodigo))],
        // as cores dos tokens já passam 4.5:1; sem isso o Expressive Code clareia até 5.5
        minSyntaxHighlightingColorContrast: 4.5,
        useStarlightUiThemeColors: false,
        useStarlightDarkModeSwitch: false,
        styleOverrides: {
          codeBackground: "var(--codigo-fundo)",
          codeForeground: "var(--codigo-texto)",
          borderColor: "var(--codigo-fundo)",
          borderRadius: "var(--raio-md)",
          codeFontFamily: "var(--font-mono)",
          uiFontFamily: "var(--font-inter)",
          frames: {
            editorBackground: "var(--codigo-fundo)",
            terminalBackground: "var(--codigo-fundo)",
            editorActiveTabBackground: "var(--codigo-fundo)",
            editorTabBarBackground: "var(--cinza-900)",
            terminalTitlebarBackground: "var(--cinza-900)",
            frameBoxShadowCssValue: "none",
          },
        },
      },
      social: [],
      sidebar: [
        { label: "Começando", collapsed: true, items: ["index", "instalacao", "plataformas"] },
        { label: "Como ele percebe o que acontece", collapsed: true, items: ["deteccao/camadas", "deteccao/datalayer", "deteccao/assistente"] },
        { label: "Eventos e regras", collapsed: true, items: ["eventos/eventos", "eventos/regras", "eventos/atributos", "eventos/modo-de-teste"] },
        { label: "Comandos", collapsed: true, items: ["comandos"] },
        { label: "Personalização", collapsed: true, items: ["personalizacao/formas-e-cores", "personalizacao/chapeus", "personalizacao/humores", "personalizacao/posicao", "personalizacao/cochilo-e-passeio"] },
        { label: "Para desenvolvedores", collapsed: true, items: ["dev/configsite", "dev/rota-publica", "dev/componente-react", "dev/registrar", "dev/csp"] },
        { label: "Privacidade e desempenho", collapsed: true, items: ["privacidade"] },
        { label: "Perguntas frequentes", collapsed: true, items: ["perguntas"] },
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
