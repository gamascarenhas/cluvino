/* Lê e confere as variáveis de ambiente uma vez, na subida. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

/** Valor da variável, ou do arquivo em NOME_FILE.
    POR QUE: em produção os segredos chegam por secrets do Docker (arquivos), nunca pela imagem nem por ARG (S8). */
export function ler(nome: string): string | undefined {
  if (process.env[nome]) return process.env[nome];
  const arquivo = process.env[`${nome}_FILE`];
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- POR QUE: caminho de NOME_FILE, definido no deploy, nunca vindo de quem usa
  return arquivo ? readFileSync(arquivo, "utf8").trim() || undefined : undefined;
}

const exigir = (nome: string): string => {
  const v = ler(nome);
  if (!v) throw new Error(`falta a variável ${nome}`);
  return v;
};
const url = (nome: string) => {
  const v = exigir(nome);
  if (!/^https:\/\/[^/]+$/.test(v)) throw new Error(`${nome} precisa ser https e sem barra no fim`);
  return v;
};

const urlApp = url("URL_APP");
/* Produção é qualquer endereço que não seja .localhost. */
const producao = !new URL(urlApp).hostname.endsWith(".localhost");

/* POR QUE: segredo curto ou copiado do exemplo deixa forjar sessões e ler os segredos do 2FA.
   Em produção a API nem sobe assim; em dev o compose usa valores próprios de desenvolvimento. */
const PROIBIDOS = new Set(["troque-por-um-segredo-de-verdade", "desenvolvimento-nao-use-em-producao-sessao-0000", "desenvolvimento-nao-use-em-producao-2fa-000000"]);
const segredo = (nome: string) => {
  const v = exigir(nome);
  if (Buffer.byteLength(v) < 32) throw new Error(`${nome} precisa de pelo menos 32 bytes`);
  if (producao && (PROIBIDOS.has(v) || v.startsWith("desenvolvimento-"))) throw new Error(`${nome} está com um valor de exemplo`);
  return v;
};

if (producao && process.env.NODE_ENV !== "production") throw new Error("em produção, NODE_ENV precisa ser production");

export const ambiente = {
  producao,
  porta: Number(process.env.PORTA ?? 3000),
  urlApp,
  urlApi: url("URL_API"),
  bancoUrl: exigir("DATABASE_URL"),
  segredoSessao: segredo("SEGREDO_SESSAO"),
  /** chave de 32 bytes para cifrar os segredos TOTP, derivada de CHAVE_2FA */
  chave2fa: createHash("sha256").update(segredo("CHAVE_2FA")).digest(),
  smtpUrl: exigir("SMTP_URL"),
  remetente: process.env.CORREIO_REMETENTE ?? "Cluvino <nao-responda@cluvino.com>",
  hibpUrl: process.env.HIBP_URL ?? "https://api.pwnedpasswords.com",
};

/* Detector e IA (S5). DETECTOR_HOSTS_PERMITIDOS só existe em dev e testes (loja.cluvino.localhost). */
const permitidos = new Set((process.env.DETECTOR_HOSTS_PERMITIDOS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean));
if (producao && permitidos.size) throw new Error("em produção, DETECTOR_HOSTS_PERMITIDOS precisa ficar vazia");
const provedor = (process.env.IA_PROVEDOR ?? "nenhum").toLowerCase();
if (!["anthropic", "openai", "nenhum", "falsa"].includes(provedor)) throw new Error("IA_PROVEDOR precisa ser anthropic, openai ou nenhum");
if (producao && provedor === "falsa") throw new Error("a IA falsa só existe fora de produção");

export const detector = {
  permitidos,
  /** CA local do nginx em dev, lida na hora da detecção (o nginx pode subir depois da API) */
  caArquivo: process.env.DETECTOR_CA,
  agente: `CluvinoDetector/1.0 (+${process.env.URL_SITE ?? "https://cluvino.com"}/detector)`,
  // POR QUE: a IA_CHAVE existe só aqui no servidor; nunca vai para o app, o widget, o log ou uma mensagem de erro
  ia: { provedor, chave: ler("IA_CHAVE"), modelo: process.env.IA_MODELO || undefined },
};
