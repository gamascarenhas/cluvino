/* Senhas: argon2id pelo crypto do próprio Node (sem dependência nativa) e checagem de vazamento.
   POR QUE argon2id nos parâmetros da OWASP (19 MiB, 2 passadas, paralelismo 1): resiste a quebra por GPU
   se o banco vazar. Nunca bcrypt, SHA ou MD5 (S3). */
import { argon2, createHash, randomBytes } from "node:crypto";
import { promisify } from "node:util";
import { ambiente } from "../ambiente";
import { log } from "../log";
import { iguais } from "./tokens";

const derivar = promisify(argon2);
const PARAMS = { memoria: 19456, passadas: 2, paralelismo: 1, tamanho: 32 };

async function calcular(senha: string, sal: Buffer, m: number, t: number, p: number, tamanho: number) {
  return derivar("argon2id", { message: senha, nonce: sal, memory: m, passes: t, parallelism: p, tagLength: tamanho });
}

/** Formato PHC: $argon2id$v=19$m=19456,t=2,p=1$<sal>$<hash> */
export async function gerarHash(senha: string): Promise<string> {
  const sal = randomBytes(16);
  const h = await calcular(senha, sal, PARAMS.memoria, PARAMS.passadas, PARAMS.paralelismo, PARAMS.tamanho);
  return `$argon2id$v=19$m=${PARAMS.memoria},t=${PARAMS.passadas},p=${PARAMS.paralelismo}$${sal.toString("base64url")}$${h.toString("base64url")}`;
}

/* Um hash de verdade, de uma senha que ninguém sabe: login de e-mail inexistente gasta o mesmo tempo. */
let hashFalso: Promise<string> | null = null;
const falso = () => (hashFalso ??= gerarHash(randomBytes(24).toString("base64url")));

/** Confere a senha. Hash inválido (como o "!" da conta interna) nunca bate, mas gasta o mesmo tempo. */
export async function conferir(senha: string, hash: string | null): Promise<boolean> {
  const partes = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([\w-]+)\$([\w-]+)$/.exec(hash ?? "");
  const alvo = partes ?? /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([\w-]+)\$([\w-]+)$/.exec(await falso())!;
  const esperado = Buffer.from(alvo[5], "base64url");
  const h = await calcular(senha, Buffer.from(alvo[4], "base64url"), Number(alvo[1]), Number(alvo[2]), Number(alvo[3]), esperado.length);
  return iguais(h.toString("base64url"), alvo[5]) && partes !== null;
}

/** 12 a 128 caracteres; sem regras de maiúscula e símbolo (S3). */
export function senhaNoTamanho(senha: unknown): senha is string {
  if (typeof senha !== "string") return false;
  const n = [...senha].length;
  return n >= 12 && n <= 128;
}

/** POR QUE: recusa senhas que já vazaram em outros sites (contra credential stuffing). Só os 5 primeiros
    caracteres do SHA-1 saem do servidor (k-anonimato). Fora do ar, aceita a senha e registra no log. */
export async function senhaVazada(senha: string): Promise<boolean> {
  const sha1 = createHash("sha1").update(senha).digest("hex").toUpperCase();
  const prefixo = sha1.slice(0, 5), resto = sha1.slice(5);
  try {
    const r = await fetch(`${ambiente.hibpUrl}/range/${prefixo}`, { headers: { "Add-Padding": "true", "User-Agent": "Cluvino" }, signal: AbortSignal.timeout(3000) });
    if (!r.ok) throw new Error(`status ${r.status}`);
    const texto = await r.text();
    return texto.split("\n").some((l) => {
      const [sufixo, n] = l.trim().split(":");
      return sufixo === resto && Number(n) > 0;
    });
  } catch (e) {
    log.aviso("serviço de senhas vazadas fora do ar; senha aceita", { erro: (e as Error).message });
    return false;
  }
}
