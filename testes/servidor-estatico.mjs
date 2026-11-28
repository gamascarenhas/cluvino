/* Servidor estático mínimo para os testes visuais: serve a pasta RAIZ em http://0.0.0.0:PORTA.
   Sem dependências; só node:http. Uso: node testes/servidor-estatico.mjs <pasta> <porta> */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const raiz = path.resolve(process.argv[2] ?? ".");
const porta = Number(process.argv[3] ?? 4173);
const tipos = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json" };

http.createServer((req, res) => {
  const caminho = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
  const arquivo = path.join(raiz, caminho);
  // POR QUE: impede "../" de sair da pasta servida (path traversal).
  if (!arquivo.startsWith(raiz + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(arquivo, (erro, dados) => {
    if (erro) { res.writeHead(404).end(); return; }
    res.writeHead(200, { "Content-Type": tipos[path.extname(arquivo)] ?? "application/octet-stream" }).end(dados);
  });
}).listen(porta, "0.0.0.0");
