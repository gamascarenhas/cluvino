/* Ajuda dos testes de API: contas de teste, e-mails do Mailpit, TOTP e acesso direto à API. */
import { createHmac, randomBytes, randomInt } from "node:crypto";
import { expect, request as pw, type APIRequestContext } from "@playwright/test";

const v = (n: string) => { const x = process.env[n]; if (!x) throw new Error(`falta ${n}`); return x; };
export const APP = v("URL_APP"), API = v("URL_API"), MAILPIT = v("MAILPIT_URL"), API_DIRETA = v("API_DIRETA");

/** Contexto que fala com o app pelo nginx (HTTPS, cookie de sessão), como o navegador. */
export const contexto = () => pw.newContext({ baseURL: APP, ignoreHTTPSErrors: true, extraHTTPHeaders: { Origin: APP } });

/** Contexto direto na API, fingindo um IP de cliente (X-Forwarded-For). Só a rede interna alcança. */
export const direto = (ip = `10.${randomInt(255)}.${randomInt(255)}.${randomInt(1, 255)}`) =>
  pw.newContext({ baseURL: API_DIRETA, extraHTTPHeaders: { Origin: APP, "X-Forwarded-For": ip } });

export const novoEmail = () => `teste-${Date.now()}-${randomBytes(3).toString("hex")}@exemplo.com.br`;
export const novaSenha = () => `Cluvino-${randomBytes(12).toString("base64url")}`;

interface Msg { ID: string; Subject: string }
/** Espera o e-mail mais recente para o endereço (com o assunto, se dado) e devolve o texto. */
export async function lerEmail(para: string, assunto?: string, depoisDe = 0): Promise<{ texto: string; assunto: string }> {
  const ctx = await pw.newContext({ baseURL: MAILPIT });
  for (let i = 0; i < 50; i++) {
    const r = await ctx.get(`/api/v1/search?query=${encodeURIComponent(`to:"${para}"`)}`);
    const msgs = ((await r.json()).messages ?? []) as Msg[];
    const achou = msgs.filter((m) => !assunto || m.Subject.includes(assunto));
    if (achou.length > depoisDe) {
      const m = await (await ctx.get(`/api/v1/message/${achou[0].ID}`)).json();
      await ctx.dispose();
      return { texto: m.Text as string, assunto: m.Subject as string };
    }
    await new Promise((ok) => setTimeout(ok, 200));
  }
  throw new Error(`nenhum e-mail para ${para}${assunto ? ` com "${assunto}"` : ""}`);
}

export const contarEmails = async (para: string) => {
  const ctx = await pw.newContext({ baseURL: MAILPIT });
  const n = ((await (await ctx.get(`/api/v1/search?query=${encodeURIComponent(`to:"${para}"`)}`)).json()).messages ?? []).length as number;
  await ctx.dispose();
  return n;
};

/** Token do link (depois do #) num e-mail. */
export const tokenDoLink = (texto: string, caminho: string) => {
  const m = new RegExp(`(https://[^\\s]+${caminho})#([\\w-]+)`).exec(texto);
  if (!m) throw new Error(`link ${caminho} não encontrado`);
  return { base: m[1], token: m[2] };
};

/** Cria conta confirmada e devolve um contexto logado. */
export async function contaPronta(): Promise<{ ctx: APIRequestContext; email: string; senha: string }> {
  const email = novoEmail(), senha = novaSenha();
  const d = await direto();
  expect((await d.post("/api/contas", { data: { nome: "Teste", email, senha } })).status()).toBe(202);
  const { texto } = await lerEmail(email, "Confirme");
  expect((await d.post("/api/contas/verificar", { data: { token: tokenDoLink(texto, "/conta/verificar").token } })).status()).toBe(200);
  await d.dispose();
  const ctx = await contexto();
  expect((await ctx.post("/api/sessao", { data: { email, senha } })).status()).toBe(200);
  return { ctx, email, senha };
}

/* TOTP igual ao dos aplicativos autenticadores (RFC 6238). */
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function totp(segredo: string, passo = Math.floor(Date.now() / 30000)): string {
  let bits = 0, valor = 0;
  const bytes: number[] = [];
  for (const c of segredo) { valor = (valor << 5) | B32.indexOf(c); bits += 5; if (bits >= 8) { bytes.push((valor >>> (bits - 8)) & 255); bits -= 8; } }
  const cont = Buffer.alloc(8); cont.writeBigUInt64BE(BigInt(passo));
  const h = createHmac("sha1", Buffer.from(bytes)).update(cont).digest();
  const o = h[h.length - 1] & 15;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
}

/** Valor do cookie de sessão num Set-Cookie. */
export const cookieSessao = (setCookie: string | undefined) => /__Host-sessao=([^;]*)/.exec(setCookie ?? "")?.[1] ?? null;
