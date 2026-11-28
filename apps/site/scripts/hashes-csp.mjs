/* Depois do build: junta os hashes SHA-256 de todos os scripts inline do dist e grava em dist/_csp-scripts.txt.
   POR QUE: o site é estático e servido pelo Caddy, então não dá para usar nonce. A CSP de produção libera só estes
   scripts inline, pelo hash; qualquer outro script inline (injetado) é bloqueado (S7). */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const dist = process.argv[2] ?? "dist";
const hashes = new Set();
const html = (p) => fs.readdirSync(p, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? html(path.join(p, e.name)) : e.name.endsWith(".html") ? [path.join(p, e.name)] : []));
for (const arquivo of html(dist)) {
  for (const m of fs.readFileSync(arquivo, "utf8").matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
    if (m[1].trim()) hashes.add(`'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
  }
}
fs.writeFileSync(path.join(dist, "_csp-scripts.txt"), [...hashes].sort().join(" "));
console.log(`[site] ${hashes.size} scripts inline com hash em ${dist}/_csp-scripts.txt`);
