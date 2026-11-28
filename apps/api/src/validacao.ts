/* Validação na borda: formato e tamanho de tudo que entra (S4). */

export class ErroHttp extends Error {
  constructor(public status: number, public publica: string, public extra: Record<string, unknown> = {}) { super(publica); }
}
export const erro = (status: number, mensagem: string, extra?: Record<string, unknown>) => new ErroHttp(status, mensagem, extra);

const CONTROLE = /[\u0000-\u001f\u007f]/g;

/** Texto curto de uma linha: tira caracteres de controle e espaços das pontas. */
export function texto(v: unknown, campo: string, min: number, max: number): string {
  if (typeof v !== "string") throw erro(400, `Preencha ${campo}.`);
  const t = v.replace(CONTROLE, "").trim();
  if ([...t].length < min || [...t].length > max) throw erro(400, `${campo[0].toUpperCase()}${campo.slice(1)} precisa ter de ${min} a ${max} caracteres.`);
  return t;
}

/** E-mail em minúsculas. O tamanho é conferido antes da expressão, que é simples e linear. */
export function email(v: unknown): string {
  if (typeof v !== "string" || v.length > 254) throw erro(400, "E-mail inválido.");
  const e = v.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(e)) throw erro(400, "E-mail inválido.");
  return e;
}

/** Domínio do site: só o nome do host, em minúsculas, sem protocolo, caminho ou porta. Vazio vira null. */
export function dominio(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v !== "string" || v.length > 300) throw erro(400, "Domínio inválido.");
  let host: string;
  try {
    host = new URL(/^https?:\/\//i.test(v.trim()) ? v.trim() : `https://${v.trim()}`).hostname.toLowerCase();
  } catch {
    throw erro(400, "Domínio inválido.");
  }
  if (host.length > 253 || !/^(?=.{1,253}$)([a-z0-9-]{1,63}\.)+[a-z][a-z0-9-]{1,62}$/.test(host) || host.split(".").some((p) => p.startsWith("-") || p.endsWith("-")))
    throw erro(400, "Domínio inválido. Use algo como minhaloja.com.br.");
  return host;
}

export const objetoOuVazio = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
