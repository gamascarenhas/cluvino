/* Postgres pelo pg, com pool limitado e tempo máximo por consulta.
   SQL só com parâmetros ($1, $2): nenhuma string de SQL é montada com dado de fora (S4). */
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { ambiente } from "./ambiente";
import { log } from "./log";

export const banco = new pg.Pool({
  connectionString: ambiente.bancoUrl,
  // POR QUE: pool com teto e consulta com tempo máximo; sob carga, a API recusa rápido em vez de enfileirar até cair (S9).
  max: 10,
  connectionTimeoutMillis: 3000,
  idleTimeoutMillis: 30000,
  statement_timeout: 5000,
});
banco.on("error", (e) => log.erro("erro no pool do banco", { erro: e.message }));

export const consulta = <T extends pg.QueryResultRow = pg.QueryResultRow>(sql: string, valores: unknown[] = []) =>
  banco.query<T>(sql, valores);

/** Roda uma função dentro de uma transação. */
export async function transacao<T>(f: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await banco.connect();
  try {
    await c.query("begin");
    const r = await f(c);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback").catch(() => undefined);
    throw e;
  } finally {
    c.release();
  }
}

/* Migrações em SQL puro, na ordem do nome do arquivo, uma vez cada.
   POR QUE: rodam ao subir porque o alvo é uma VPS com uma instância da API. A trava consultiva impede
   duas instâncias de migrarem juntas; com várias instâncias, rode as migrações num passo próprio do deploy. */
export async function migrar(pasta: string) {
  const c = await banco.connect();
  try {
    await c.query("select pg_advisory_lock(727001)");
    await c.query("create table if not exists migracoes (nome text primary key, aplicada_em timestamptz not null default now())");
    const feitas = new Set((await c.query<{ nome: string }>("select nome from migracoes")).rows.map((r) => r.nome));
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- POR QUE: pasta fixa das migrações (PASTA_MIGRACOES), nunca vinda de quem usa
    for (const nome of fs.readdirSync(pasta).filter((f) => f.endsWith(".sql")).sort()) {
      if (feitas.has(nome)) continue;
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- POR QUE: arquivo listado acima, da pasta fixa
      const sql = fs.readFileSync(path.join(pasta, nome), "utf8");
      await c.query("begin");
      try {
        await c.query(sql);
        await c.query("insert into migracoes (nome) values ($1)", [nome]);
        await c.query("commit");
        log.info("migração aplicada", { nome });
      } catch (e) {
        await c.query("rollback");
        throw e;
      }
    }
  } finally {
    await c.query("select pg_advisory_unlock(727001)").catch(() => undefined);
    c.release();
  }
}
