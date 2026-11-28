/* Gera dist/cluvino.zip, instalável em Plugins > Adicionar novo > Enviar plugin.
   Zip escrito à mão com o zlib do Node (deflate e crc32): poucas linhas no lugar de uma dependência. */
import fs from "node:fs";
import path from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const origem = fileURLToPath(new URL("../cluvino/", import.meta.url));
// saída: o caminho do argumento, ou dist/cluvino.zip
const destino = process.argv[2] ? path.resolve(process.argv[2]) : fileURLToPath(new URL("../dist/cluvino.zip", import.meta.url));

const arquivos = fs.readdirSync(origem, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => path.join(e.parentPath ?? e.path, e.name))
  .sort();

const locais = [];
const centrais = [];
let deslocamento = 0;
for (const arquivo of arquivos) {
  const dados = fs.readFileSync(arquivo);
  const nome = Buffer.from(`cluvino/${path.relative(origem, arquivo).split(path.sep).join("/")}`);
  const comprimido = deflateRawSync(dados, { level: 9 });
  const crc = crc32(dados);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(8, 8);
  local.writeUInt32LE(0, 10); local.writeUInt32LE(crc, 14); local.writeUInt32LE(comprimido.length, 18); local.writeUInt32LE(dados.length, 22);
  local.writeUInt16LE(nome.length, 26); local.writeUInt16LE(0, 28);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x0800, 8);
  central.writeUInt16LE(8, 10); central.writeUInt32LE(0, 12); central.writeUInt32LE(crc, 16); central.writeUInt32LE(comprimido.length, 20);
  central.writeUInt32LE(dados.length, 24); central.writeUInt16LE(nome.length, 28); central.writeUInt32LE(deslocamento, 42);
  locais.push(local, nome, comprimido);
  centrais.push(central, nome);
  deslocamento += local.length + nome.length + comprimido.length;
}
const tamanhoCentral = centrais.reduce((t, b) => t + b.length, 0);
const fim = Buffer.alloc(22);
fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(arquivos.length, 8); fim.writeUInt16LE(arquivos.length, 10);
fim.writeUInt32LE(tamanhoCentral, 12); fim.writeUInt32LE(deslocamento, 16);
fs.mkdirSync(path.dirname(destino), { recursive: true });
fs.writeFileSync(destino, Buffer.concat([...locais, ...centrais, fim]));
console.log(`[wordpress] ${destino} com ${arquivos.length} arquivos`);
