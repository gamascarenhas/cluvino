/* Tokens aleatórios e o hash que vai para o banco. */
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { ambiente } from "../ambiente";

/** 32 bytes de crypto.randomBytes, em base64url. */
export const novoToken = () => randomBytes(32).toString("base64url");

/** POR QUE: o banco guarda só o HMAC-SHA-256 do token com o SEGREDO_SESSAO. Quem copiar o banco
    não consegue usar sessões nem links de verificação e recuperação (S3). */
export const hashToken = (token: string) => createHmac("sha256", ambiente.segredoSessao).update(token).digest("base64url");

/** POR QUE: comparação em tempo constante, para o tempo de resposta não revelar quantos caracteres batem. */
export function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/* IDs de site: 8 caracteres de um alfabeto sem letras parecidas. */
export const ALFABETO_ID = "23456789abcdefghjkmnpqrstuvwxyz";
export const novoIdSite = () => Array.from({ length: 8 }, () => ALFABETO_ID[randomInt(ALFABETO_ID.length)]).join("");
/** POR QUE: a rota pública só aceita esse formato; qualquer outro responde 404 sem consultar o banco (S4).
    A única exceção é o site de demonstração "cluvinoo", criado pela migração com ID fixo. */
export const ID_DEMO = "cluvinoo";
export const idSiteValido = (id: string) => id === ID_DEMO || /^[23456789abcdefghjkmnpqrstuvwxyz]{8}$/.test(id);
