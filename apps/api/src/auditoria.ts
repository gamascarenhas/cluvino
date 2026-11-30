/* Log de auditoria por usuário; aparece na tela Conta como "atividade recente". */
import type pg from "pg";
import { consulta } from "./banco";

export type Acao =
  | "login" | "falha_login" | "sair" | "conta_criada" | "email_verificado" | "email_trocado" | "senha_trocada"
  | "recuperacao_pedida" | "recuperacao_feita" | "2fa_ligado" | "2fa_desligado" | "2fa_codigo_recuperacao"
  | "sessao_encerrada" | "site_criado" | "site_apagado" | "dados_baixados" | "deteccao";

export const registrar = (usuarioId: string, acao: Acao, detalhe?: string, c?: pg.PoolClient) =>
  ((sql: string, v: unknown[]) => (c ? c.query(sql, v) : consulta(sql, v)))(
    "insert into auditoria (usuario_id, acao, detalhe) values ($1, $2, $3)", [usuarioId, acao, detalhe?.slice(0, 200) ?? null]);
