/* Gera a página 404 da API e do CDN, que não têm build: HTML estático com o mesmo Erro404 e o mesmo Logo do
   design system, o CSS dos tokens e as fontes do próprio domínio. O nginx serve de infra/paginas/<app>/_erro/
   (veja infra/nginx/comum.conf.template). Roda antes do dev e do build do site (npm run paginas-erro); a saída
   fica no .gitignore. Rodar: npx tsx scripts/paginas-erro.tsx */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { Logo } from "../packages/ui/logo/Logo";
import { Erro404 } from "../packages/ui/componentes/Erro404/Erro404";
import { APLICACOES } from "../packages/ui/logo/desenho";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (arquivo: string) => fs.readFileSync(path.join(raiz, arquivo), "utf8");
const docs = process.env.URL_DOCS;
if (!docs) throw new Error("falta URL_DOCS");

/* o mesmo CSS que o site e o app recebem do ui.css, menos o realce de código e os componentes de formulário */
const FONTES: [string, number, string][] = [["Sora", 600, "sora/files/sora-latin-600-normal.woff2"], ["Sora", 700, "sora/files/sora-latin-700-normal.woff2"], ["Inter", 400, "inter/files/inter-latin-400-normal.woff2"]];
const css = [
  ...FONTES.map(([familia, peso, arquivo]) =>
    `@font-face { font-family: "${familia}"; font-weight: ${peso}; font-display: swap; src: url(./${path.basename(arquivo)}) format("woff2"); }`),
  ler("packages/ui/tokens/tokens.css"),
  ler("packages/ui/base.css"),
  ler("packages/ui/contexto.css"),
  ler("packages/ui/logo/logo.css"),
  ler("packages/ui/componentes/Erro404/erro404.css"),
  // o fim do ui.css (botões, chips, fileira), sem os @import
  ler("packages/ui/ui.css").replace(/^@import .*$/gm, ""),
  `.topo { display: flex; align-items: center; justify-content: space-between; gap: 16px; max-width: 1080px; margin: 0 auto; padding: 16px; }`,
].join("\n");

for (const aplicacao of ["api", "cdn"] as const) {
  const { cor, produto } = APLICACOES[aplicacao];
  const corpo = renderToStaticMarkup(
    <>
      <header className="topo">
        <Logo aplicacao={aplicacao} href={docs} />
        <nav className="cv-fileira" aria-label="Menu"><a className="cv-chip" href={docs}>Documentação</a></nav>
      </header>
      <main>
        <Erro404 aplicacao={aplicacao} voltar={{ href: docs, rotulo: "Ver a documentação" }}
          texto={`Este endereço não existe no ${produto === "api" ? "domínio da API" : "CDN"} do Cluvino. A documentação mostra os endereços que existem.`} />
      </main>
    </>,
  );
  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Página não encontrada · cluvino ${produto}</title>
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/_erro/erro.css">
</head>
<body class="cv-pagina cv-cor-${cor}">
${corpo}
</body>
</html>
`;
  const pasta = path.join(raiz, "infra/paginas", aplicacao, "_erro");
  fs.mkdirSync(pasta, { recursive: true });
  fs.writeFileSync(path.join(pasta, "404.html"), html);
  fs.writeFileSync(path.join(pasta, "erro.css"), css);
  fs.writeFileSync(path.join(pasta, "404.json"), `{"erro":"Não encontrado."}\n`);
  for (const [, , arquivo] of FONTES) fs.copyFileSync(path.join(raiz, "node_modules/@fontsource", arquivo), path.join(pasta, path.basename(arquivo)));
}
console.log("[paginas-erro] api e cdn");
