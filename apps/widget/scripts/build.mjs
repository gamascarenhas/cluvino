/* Gera os arquivos do widget em dist/:
     dist/v1/cluvino.js       o widget que vai no site dos clientes, servido pelo CDN
     dist/v1/cluvino-teste.js o painel do modo de teste (#cluvino-teste), fora da conta do limite
     dist/exemplo-loja.html  uma loja de teste usando o widget (o teste visual usa ela)
   Os endereços da API e do CDN vêm de URL_API e URL_CDN; o build falha sem eles.
   Uso: node scripts/build.mjs [--observar] */
import { build, context } from "esbuild";
import fs from "node:fs";
import { gzipSync } from "node:zlib";

const exigir = (nome) => {
  const v = process.env[nome];
  if (!v || !/^https:\/\/[^/]+$/.test(v)) {
    console.error(`[widget] ${nome} precisa ser um endereço https sem barra no fim, como https://api.cluvino.com`);
    process.exit(1);
  }
  return v;
};
const api = exigir("URL_API");
const cdn = exigir("URL_CDN");
const observar = process.argv.includes("--observar");

// POR QUE: o cluvino.js roda no site de cada cliente; cada KB pesa para todos os visitantes de todos eles.
const LIMITE_GZIP = 35 * 1024;

/* Confere o tamanho compactado e copia a loja de exemplo. Devolve false se passou do limite. */
const conferir = () => {
  const js = fs.readFileSync("dist/v1/cluvino.js");
  const gz = gzipSync(js, { level: 9 }).length;
  fs.copyFileSync("exemplos/loja.html", "dist/exemplo-loja.html");
  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
  console.log(`[widget] dist/v1/cluvino.js  ${kb(js.length)}  (${kb(gz)} com gzip, limite ${kb(LIMITE_GZIP)})`);
  if (gz > LIMITE_GZIP) {
    console.error(`[widget] cluvino.js passou do limite de ${kb(LIMITE_GZIP)} com gzip`);
    return false;
  }
  return true;
};

const opcoes = {
  entryPoints: { cluvino: "src/index.ts", "cluvino-teste": "src/teste/painel.ts" },
  outdir: "dist/v1",
  format: "iife",
  bundle: true,
  minify: true,
  jsx: "automatic",
  target: "es2019",
  loader: { ".css": "text" },
  define: { "process.env.NODE_ENV": '"production"', __API__: JSON.stringify(api), __CDN__: JSON.stringify(cdn) },
  /* Preact no lugar do React: mesma API, bem mais leve para o site do cliente */
  alias: { react: "preact/compat", "react-dom/client": "preact/compat/client", "react-dom": "preact/compat", "react/jsx-runtime": "preact/jsx-runtime" },
  legalComments: "none",
  logLevel: "warning",
};

// limpa só o conteúdo: a pasta dist fica montada no Caddy e não pode ser trocada por outra
fs.rmSync("dist/v1", { recursive: true, force: true });
fs.mkdirSync("dist/v1", { recursive: true });

if (observar) {
  const ctx = await context({
    ...opcoes,
    plugins: [{ name: "conferir", setup: (b) => b.onEnd((r) => { if (!r.errors.length) conferir(); }) }],
  });
  await ctx.watch();
  console.log("[widget] observando mudanças");
} else {
  await build(opcoes);
  if (!conferir()) process.exit(1);
}
