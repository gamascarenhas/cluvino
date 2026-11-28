/* Lê e confere as variáveis de ambiente uma vez, na subida. */
import { createHash } from "node:crypto";

const exigir = (nome: string): string => {
  const v = process.env[nome];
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
