/* Sites do usuário logado.
   POR QUE: toda consulta com :id confere no próprio where que o site é do usuário (id = $1 and usuario_id = $2).
   Site de outro usuário responde 404, nunca 403, para não confirmar que ele existe (IDOR, S4). */
import { normalizar } from "@cluvino/config";
import { Router } from "express";
import { registrar } from "../auditoria";
import { consulta } from "../banco";
import { idSiteValido, novoIdSite } from "../seguranca/tokens";
import { sessao } from "../sessao";
import { dominio, erro, objetoOuVazio, texto } from "../validacao";

export const sites = Router();
const MAX_SITES = 100;
const NAO_ACHOU = "Site não encontrado.";

type Linha = { id: string; nome: string; dominio: string | null; config: unknown; visto_em: Date | null; criado_em: Date; atualizado_em: Date };
const publico = (s: Linha) => ({
  id: s.id, nome: s.nome, dominio: s.dominio, config: normalizar(s.config),
  vistoEm: s.visto_em, criadoEm: s.criado_em, atualizadoEm: s.atualizado_em,
});
const CAMPOS = "id, nome, dominio, config, visto_em, criado_em, atualizado_em";

const idDaRota = (id: string) => {
  if (!idSiteValido(id)) throw erro(404, NAO_ACHOU);
  return id;
};

/** Gera um ID livre; tenta de novo se já existir. */
async function inserir(usuarioId: string, nome: string, dom: string | null, config: unknown): Promise<Linha> {
  for (let i = 0; i < 5; i++) {
    const r = await consulta<Linha>(
      `insert into sites (id, usuario_id, nome, dominio, config) values ($1, $2, $3, $4, $5) on conflict (id) do nothing returning ${CAMPOS}`,
      [novoIdSite(), usuarioId, nome, dom, JSON.stringify(config)],
    );
    if (r.rows[0]) return r.rows[0];
  }
  throw new Error("não foi possível gerar um ID de site livre");
}

const contarSites = async (usuarioId: string) =>
  Number((await consulta<{ n: string }>("select count(*) as n from sites where usuario_id = $1", [usuarioId])).rows[0].n);

sites.get("/", async (_req, res) => {
  const r = await consulta<Linha>(`select ${CAMPOS} from sites where usuario_id = $1 order by atualizado_em desc`, [sessao(res).usuario.id]);
  res.json(r.rows.map(publico));
});

sites.post("/", async (req, res) => {
  const { usuario } = sessao(res);
  if ((await contarSites(usuario.id)) >= MAX_SITES) throw erro(409, `Você chegou ao limite de ${MAX_SITES} sites.`);
  const c = objetoOuVazio(req.body);
  // POR QUE: a configuração passa pelo mesmo normalizar() do widget antes de ir para o banco; nada de
  // validação paralela. Cor, link ou campo estranho não entra.
  const s = await inserir(usuario.id, texto(c.nome ?? "Meu site", "o nome", 1, 80), dominio(c.dominio), normalizar(c.config));
  await registrar(usuario.id, "site_criado", s.id);
  res.status(201).json(publico(s));
});

sites.get("/:id", async (req, res) => {
  const r = await consulta<Linha>(`select ${CAMPOS} from sites where id = $1 and usuario_id = $2`, [idDaRota(req.params.id), sessao(res).usuario.id]);
  if (!r.rows[0]) throw erro(404, NAO_ACHOU);
  res.json(publico(r.rows[0]));
});

sites.put("/:id", async (req, res) => {
  const id = idDaRota(req.params.id);
  const { usuario } = sessao(res);
  const c = objetoOuVazio(req.body);
  const r = await consulta<Linha>(
    `update sites set
       nome = coalesce($3, nome),
       dominio = case when $4::boolean then $5 else dominio end,
       config = coalesce($6::jsonb, config),
       atualizado_em = now()
     where id = $1 and usuario_id = $2 returning ${CAMPOS}`,
    [
      id, usuario.id,
      c.nome === undefined ? null : texto(c.nome, "o nome", 1, 80),
      c.dominio !== undefined, c.dominio === undefined ? null : dominio(c.dominio),
      c.config === undefined ? null : JSON.stringify(normalizar(c.config)),
    ],
  );
  if (!r.rows[0]) throw erro(404, NAO_ACHOU);
  res.json(publico(r.rows[0]));
});

sites.post("/:id/duplicar", async (req, res) => {
  const id = idDaRota(req.params.id);
  const { usuario } = sessao(res);
  const r = await consulta<Linha>(`select ${CAMPOS} from sites where id = $1 and usuario_id = $2`, [id, usuario.id]);
  const original = r.rows[0];
  if (!original) throw erro(404, NAO_ACHOU);
  if ((await contarSites(usuario.id)) >= MAX_SITES) throw erro(409, `Você chegou ao limite de ${MAX_SITES} sites.`);
  const nome = `${original.nome} (cópia)`.slice(0, 80);
  const s = await inserir(usuario.id, nome, original.dominio, normalizar(original.config));
  await registrar(usuario.id, "site_criado", s.id);
  res.status(201).json(publico(s));
});

sites.delete("/:id", async (req, res) => {
  const id = idDaRota(req.params.id);
  const { usuario } = sessao(res);
  const r = await consulta("delete from sites where id = $1 and usuario_id = $2", [id, usuario.id]);
  if (!r.rowCount) throw erro(404, NAO_ACHOU);
  await registrar(usuario.id, "site_apagado", id);
  res.status(204).end();
});

/* Instalação: o widget avisa que apareceu no domínio do site pelo visto_em da rota pública. */
sites.get("/:id/instalacao", async (req, res) => {
  const r = await consulta<{ visto_em: Date | null }>("select visto_em from sites where id = $1 and usuario_id = $2", [idDaRota(req.params.id), sessao(res).usuario.id]);
  if (!r.rows[0]) throw erro(404, NAO_ACHOU);
  res.json({ instalado: !!r.rows[0].visto_em, vistoEm: r.rows[0].visto_em });
});
