/* Servidor estático mínimo para os testes: serve a pasta RAIZ em http://0.0.0.0:PORTA.
   Sem dependências; só node:http. Pasta vira index.html. Uso: node testes/servidor-estatico.mjs <pasta> <porta> */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const raiz = path.resolve(process.argv[2] ?? ".");
const porta = Number(process.argv[3] ?? 4173);
const tipos = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".wasm": "application/wasm", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8",
};

http.createServer((req, res) => {
  const caminho = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
  let arquivo = path.join(raiz, caminho);
  // POR QUE: impede "../" de sair da pasta servida (path traversal).
  if (arquivo !== raiz && !arquivo.startsWith(raiz + path.sep)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(arquivo) && fs.statSync(arquivo).isDirectory()) arquivo = path.join(arquivo, "index.html");
  fs.readFile(arquivo, (erro, dados) => {
    if (erro) { res.writeHead(404).end(); return; }
    res.writeHead(200, { "Content-Type": tipos[path.extname(arquivo)] ?? "application/octet-stream" }).end(dados);
  });
}).listen(porta, "0.0.0.0");
