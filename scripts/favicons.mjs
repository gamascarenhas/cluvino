/* Copia os favicons de assets/favicons/ (a origem, no git) para onde cada domínio os serve.
   Roda antes do dev e do build do site, do app e da docs (npm run favicons). As cópias ficam no .gitignore.
   Os arquivos são copiados como estão, sem editar as imagens. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DESTINOS = {
  site: "apps/site/public",
  app: "apps/app/public",
  docs: "apps/docs/public",
  // a API e o CDN não têm build: o nginx serve estes direto (infra/nginx)
  api: "infra/favicons/api",
  cdn: "infra/favicons/cdn",
};

for (const [pasta, destino] of Object.entries(DESTINOS)) {
  const origem = path.join(raiz, "assets/favicons", pasta);
  const alvo = path.join(raiz, destino);
  fs.mkdirSync(alvo, { recursive: true });
  const arquivos = fs.readdirSync(origem);
  if (!arquivos.includes("favicon.ico")) throw new Error(`faltam os favicons em ${origem}`);
  for (const a of arquivos) {
    const de = path.join(origem, a), para = path.join(alvo, a);
    const igual = () => fs.existsSync(para) && fs.readFileSync(para).equals(fs.readFileSync(de));
    if (igual()) continue;
    // POR QUE: em dev o site, o app e a docs sobem juntos e copiam os mesmos arquivos; no Windows a cópia
    // paralela falha com EPERM. Se outro processo já deixou o arquivo igual, está certo.
    try { fs.copyFileSync(de, para); } catch (e) { if (!igual()) throw e; }
  }
}
console.log(`[favicons] ${Object.keys(DESTINOS).length} domínios`);
