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

/** Rótulo de domínio (entre pontos): letras, números e hífen, sem hífen nas pontas. */
const rotuloValido = (r: string, max = 63) => r.length >= 1 && r.length <= max && /^[a-z0-9-]+$/.test(r) && !r.startsWith("-") && !r.endsWith("-");

/** E-mail em minúsculas. Conferido por partes, sem expressão com repetição aninhada (contra ReDoS). */
export function email(v: unknown): string {
  if (typeof v !== "string" || v.length > 254) throw erro(400, "E-mail inválido.");
  const e = v.trim().toLowerCase();
  const [local, host, ...resto] = e.split("@");
  const partes = host?.split(".") ?? [];
  if (resto.length || !local || /[\s]/.test(local) || local.length > 64 || partes.length < 2 || partes.some((p) => !p || /[\s@]/.test(p)))
    throw erro(400, "E-mail inválido.");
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
  const rotulos = host.split(".");
  const tld = rotulos[rotulos.length - 1];
  if (host.length > 253 || rotulos.length < 2 || !rotulos.every((r) => rotuloValido(r)) || !/^[a-z][a-z0-9-]+$/.test(tld))
    throw erro(400, "Domínio inválido. Use algo como minhaloja.com.br.");
  return host;
}

export const objetoOuVazio = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
