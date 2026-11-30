/* Gera tokens.css, tokens.ts e ../contexto.css a partir de tokens.json, a única fonte dos valores.
   Rode depois de mudar o tokens.json: npm run tokens -w @cluvino/ui
   O tema escuro vale com data-theme="dark" no <html> e, sem escolha do usuário, segue prefers-color-scheme. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const j = JSON.parse(fs.readFileSync(path.join(aqui, "tokens.json"), "utf8"));
const AVISO = "/* Gerado por tokens/gerar.mjs a partir de tokens/tokens.json. Não edite à mão. */\n";

const cores = j.color.tokens;
const v = (s) => s.replace(/\{([\w-]+)\}/g, "var(--$1)");
const claro = cores.map((t) => `  --${t.name}: ${v(typeof t.value === "string" ? t.value : t.value.light)};`);
const escuro = cores.filter((t) => typeof t.value === "object").map((t) => `  --${t.name}: ${v(t.value.dark)};`);
const fixos = [
  ...j.spacing.tokens, ...j.radius.tokens, ...j.easing.tokens, ...j.shadow.tokens,
].map((t) => `  --${t.name}: ${t.value};`);
const familias = Object.entries(j.type.families).map(([n, f]) => `  --font-${n}: ${f};`);

// Realce de sintaxe: as cores dos personagens sobre --codigo-fundo, clareadas com o mínimo de branco
// para o texto passar 4.5:1. O comentário parte do cinza-400.
const hex = (nome) => {
  const t = cores.find((c) => c.name === nome);
  const bruto = typeof t.value === "string" ? t.value : t.value.light;
  return bruto.startsWith("{") ? hex(bruto.slice(1, -1)) : bruto;
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h) => {
  const [r, g, b] = rgb(h).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const clarear = (h, p) => "#" + rgb(h).map((x) => Math.round(x + (255 - x) * p).toString(16).padStart(2, "0")).join("").toUpperCase();
const fundoCodigo = hex("codigo-fundo");
const codigo = {};
for (const nome of ["coral", "azul", "verde", "roxo", "amarelo", "rosa", "cinza-400"]) {
  let p = 0;
  while (contraste(clarear(hex(nome), p), fundoCodigo) < 4.5) p += 0.01;
  codigo[nome === "cinza-400" ? "comentario" : nome] = clarear(hex(nome), p);
}
fixos.push(...Object.entries(codigo).map(([n, c]) => `  --codigo-${n}: ${c};`));

// classes de texto da escala tipográfica: .cv-t-titulo-pagina, .cv-t-texto...
const tipos = j.type.groups.flatMap((g) => g.styles.map((s) =>
  `.cv-t-${s.name} { font: ${s.fontWeight} ${s.fontSize}/${s.lineHeight} var(--font-${g.family});` +
  ` letter-spacing: ${s.letterSpacing ?? "normal"}; }`));

const escuroSistema = (sel, corpo) =>
  `[data-theme="dark"]${sel} {\n${corpo}\n}\n@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"])${sel} {\n${corpo.replace(/^/gm, "  ")}\n  }\n}\n`;

const css = AVISO +
  `:root, [data-theme="light"] {\n  color-scheme: light;\n${claro.join("\n")}\n}\n\n` +
  escuroSistema("", `  color-scheme: dark;\n${escuro.join("\n")}`) +
  `\n:root {\n${[...fixos, ...familias].join("\n")}\n}\n\n${tipos.join("\n")}\n`;
fs.writeFileSync(path.join(aqui, "tokens.css"), css);

// cores de contexto: todo nome que tem -escuro e -profundo. O preto é a exceção, com texto branco.
const nomes = cores.map((t) => t.name);
const contextos = nomes.filter((n) => n !== "ctx" && nomes.includes(`${n}-escuro`) && nomes.includes(`${n}-profundo`));
const bloco = (ctx, escuroC, profundo, link) =>
  `--ctx: var(--${ctx}); --ctx-escuro: var(--${escuroC}); --ctx-profundo: var(--${profundo}); --ctx-link: var(--${link});`;
let ctxCss = AVISO + "/* cv-cor-* num elemento pai recolore tudo o que está dentro. A troca anima com ease-expo-in-out. */\n";
for (const c of contextos) {
  ctxCss += `.cv-cor-${c} { ${bloco(c, `${c}-escuro`, `${c}-profundo`, `${c}-escuro`)} }\n`;
  ctxCss += escuroSistema(` .cv-cor-${c}`, `  --ctx-link: var(--${c});`);
}
ctxCss += `.cv-cor-preto { ${bloco("preto", "preto", "branco", "preto")} }\n`;
ctxCss += escuroSistema(" .cv-cor-preto", `  ${bloco("branco", "branco", "preto", "branco")}`);
fs.writeFileSync(path.join(aqui, "../contexto.css"), ctxCss);

// tokens.ts: os mesmos valores, resolvidos, para quem precisa da cor em código
const resolver = (s, tema) => {
  const t = cores.find((c) => c.name === s);
  const bruto = typeof t.value === "string" ? t.value : t.value[tema];
  return bruto.replace(/^\{([\w-]+)\}$/, (_, n) => resolver(n, tema));
};
const tema = (nome) => Object.fromEntries(cores.map((t) => [t.name, resolver(t.name, nome)]));
const fixosObj = (lista) => Object.fromEntries(lista.map((t) => [t.name, t.value]));
const ts = AVISO.replace("/*", "/*").trimEnd() + "\n" +
  `export const tokens = ${JSON.stringify({
    claro: tema("light"),
    escuro: tema("dark"),
    espacos: fixosObj(j.spacing.tokens),
    raios: fixosObj(j.radius.tokens),
    curvas: fixosObj(j.easing.tokens),
    sombras: fixosObj(j.shadow.tokens),
    fontes: j.type.families,
    codigo: { fundo: fundoCodigo, texto: hex("codigo-texto"), ...codigo },
  }, null, 2)} as const;\n\n` +
  `export const CORES_CONTEXTO = ${JSON.stringify([...contextos, "preto"])} as const;\n` +
  `export type CorContexto = (typeof CORES_CONTEXTO)[number];\n`;
fs.writeFileSync(path.join(aqui, "tokens.ts"), ts);
console.log(`[tokens] ${cores.length} cores, ${contextos.length + 1} contextos`);
