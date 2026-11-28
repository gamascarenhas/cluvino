/* Segundo fator por TOTP (RFC 6238): 6 dígitos, passos de 30 s, SHA-1, como os aplicativos autenticadores.
   O segredo vai para o banco cifrado com AES-256-GCM. */
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomInt } from "node:crypto";
import { ambiente } from "../ambiente";
import { hashToken, iguais } from "./tokens";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32(buf: Buffer): string {
  let bits = 0, valor = 0, saida = "";
  for (const b of buf) {
    valor = (valor << 8) | b;
    bits += 8;
    while (bits >= 5) { saida += B32[(valor >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) saida += B32[(valor << (5 - bits)) & 31];
  return saida;
}

function deBase32(s: string): Buffer {
  let bits = 0, valor = 0;
  const bytes: number[] = [];
  for (const c of s.replace(/=+$/, "")) {
    const i = B32.indexOf(c);
    if (i < 0) continue;
    valor = (valor << 5) | i;
    bits += 5;
    if (bits >= 8) { bytes.push((valor >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(bytes);
}

export const novoSegredo = () => base32(randomBytes(20));

export function codigo(segredo: string, passo: number): string {
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(passo));
  const h = createHmac("sha1", deBase32(segredo)).update(contador).digest();
  const o = h[h.length - 1] & 15;
  const n = (h.readUInt32BE(o) & 0x7fffffff) % 1_000_000;
  return n.toString().padStart(6, "0");
}

export const passoAtual = (agora = Date.now()) => Math.floor(agora / 30000);

/** Confere o código com folga de um passo para cada lado. Devolve o passo usado, ou null.
    POR QUE: o passo usado fica guardado e só passos maiores valem depois, contra reuso do mesmo código. */
export function conferirCodigo(segredo: string, entrada: string, ultimoPasso: number | null): number | null {
  if (!/^\d{6}$/.test(entrada)) return null;
  const agora = passoAtual();
  for (const p of [agora - 1, agora, agora + 1]) {
    if (ultimoPasso !== null && p <= ultimoPasso) continue;
    if (iguais(codigo(segredo, p), entrada)) return p;
  }
  return null;
}

export const uriOtpauth = (segredo: string, email: string) =>
  `otpauth://totp/${encodeURIComponent(`Cluvino:${email}`)}?secret=${segredo}&issuer=Cluvino&algorithm=SHA1&digits=6&period=30`;

/* Cifra do segredo: iv (12) + tag (16) + texto, em base64url. */
export function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", ambiente.chave2fa, iv);
  const dados = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), dados]).toString("base64url");
}

export function decifrar(cifrado: string): string {
  const b = Buffer.from(cifrado, "base64url");
  const d = createDecipheriv("aes-256-gcm", ambiente.chave2fa, b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}

/* Códigos de recuperação: 10, no formato xxxx-xxxx, guardados como hash. */
const ALFA = "23456789abcdefghjkmnpqrstuvwxyz";
export function novosCodigosRecuperacao(): string[] {
  const parte = () => Array.from({ length: 4 }, () => ALFA[randomInt(ALFA.length)]).join("");
  return Array.from({ length: 10 }, () => `${parte()}-${parte()}`);
}
export const hashCodigoRecuperacao = (c: string) => hashToken(`2fa:${c.trim().toLowerCase()}`);
