/* Fala com a API pelo próprio domínio do app, em /api: sem CORS e com o cookie de sessão do próprio site. */

export class ErroApi extends Error {
  constructor(public status: number, mensagem: string, public dados: Record<string, unknown> = {}) { super(mensagem); }
}

export async function api<T = unknown>(metodo: "GET" | "POST" | "PUT" | "DELETE", caminho: string, corpo?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api${caminho}`, {
      method: metodo,
      credentials: "same-origin",
      headers: corpo === undefined ? {} : { "Content-Type": "application/json" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  } catch {
    throw new ErroApi(0, "Sem conexão. Confira a internet e tente de novo.");
  }
  if (r.status === 204) return undefined as T;
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErroApi(r.status, typeof dados.erro === "string" ? dados.erro : "Algo deu errado. Tente de novo.", dados);
  return dados as T;
}

export interface Eu { nome: string; email: string; emailVerificado: boolean; doisFatores: boolean; criadoEm: string }
export interface Site {
  id: string; nome: string; dominio: string | null; config: import("@cluvino/config").ConfigSite;
  vistoEm: string | null; criadoEm: string; atualizadoEm: string;
}

export const data = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
export const dataHora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
