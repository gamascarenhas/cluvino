/* Sessão no cookie __Host-sessao.
   POR QUE: __Host- obriga Secure, Path=/ e nenhum Domain, então nenhum subdomínio consegue ler nem plantar o
   cookie; httpOnly o esconde de scripts (XSS); SameSite=Lax corta o envio em formulários de outros sites (S3). */
import type { NextFunction, Request, Response } from "express";
import type pg from "pg";
import { consulta } from "./banco";
import { hashToken, novoToken } from "./seguranca/tokens";
import { erro } from "./validacao";

export const NOME_COOKIE = "__Host-sessao";
const MAX_DIAS = 30, OCIOSA_DIAS = 7;

export interface Usuario {
  id: string; nome: string; email: string; email_verificado_em: Date | null; totp_ligado_em: Date | null; criado_em: Date;
}
export interface SessaoAtual { usuario: Usuario; idHash: string; ref: string }

const lerCookie = (req: Request) => {
  for (const parte of (req.headers.cookie ?? "").split(";")) {
    const [nome, ...valor] = parte.trim().split("=");
    if (nome === NOME_COOKIE) return valor.join("=");
  }
  return null;
};

const escreverCookie = (res: Response, valor: string, maxAge: number) =>
  res.append("Set-Cookie", `${NOME_COOKIE}=${valor}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`);

/** Cria uma sessão nova. POR QUE: ID novo a cada login, contra fixação de sessão. */
export async function abrirSessao(res: Response, usuarioId: string, agente: string | undefined, c?: pg.PoolClient) {
  const id = novoToken();
  const sql = "insert into sessoes (id, usuario_id, agente, expira_em) values ($1, $2, $3, now() + make_interval(days => $4))";
  const valores = [hashToken(id), usuarioId, (agente ?? "").slice(0, 200), MAX_DIAS];
  await (c ? c.query(sql, valores) : consulta(sql, valores));
  escreverCookie(res, id, MAX_DIAS * 86400);
}

export const limparCookie = (res: Response) => escreverCookie(res, "", 0);

/** Carrega a sessão, se houver; expira com 7 dias sem uso e 30 dias no máximo. */
export async function carregarSessao(req: Request, res: Response, proximo: NextFunction) {
  const id = lerCookie(req);
  if (id && /^[\w-]{20,100}$/.test(id)) {
    const idHash = hashToken(id);
    const r = await consulta<Usuario & { ref: string; usado_em: Date }>(
      `select u.id, u.nome, u.email, u.email_verificado_em, u.totp_ligado_em, u.criado_em, s.ref, s.usado_em
         from sessoes s join usuarios u on u.id = s.usuario_id
        where s.id = $1 and s.expira_em > now() and s.usado_em > now() - make_interval(days => $2)`,
      [idHash, OCIOSA_DIAS],
    );
    const s = r.rows[0];
    if (s) {
      const { ref, usado_em, ...usuario } = s;
      res.locals.sessao = { usuario, idHash, ref } satisfies SessaoAtual;
      if (Date.now() - new Date(usado_em).getTime() > 60_000) await consulta("update sessoes set usado_em = now() where id = $1", [idHash]);
    }
  }
  proximo();
}

/** A sessão da requisição; sem ela, 401. */
export function sessao(res: Response): SessaoAtual {
  const s = res.locals.sessao as SessaoAtual | undefined;
  if (!s) throw erro(401, "Entre na sua conta para continuar.");
  return s;
}
