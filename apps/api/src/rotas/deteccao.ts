/* POST /api/sites/:id/detectar: o assistente de detecção do app (seção 9 e S5). */
import fs from "node:fs";
import { normalizar, reacoes } from "@cluvino/config";
import { Router } from "express";
import { ambiente, detector } from "../ambiente";
import { registrar } from "../auditoria";
import { consulta } from "../banco";
import { detectar, SemAcesso } from "../detector";
import { criarIa } from "../detector/ia";
import { log } from "../log";
import { idSiteValido } from "../seguranca/tokens";
import { sessao } from "../sessao";
import { erro } from "../validacao";

export const deteccao = Router();
const ia = criarIa(detector.ia.provedor, detector.ia.chave, detector.ia.modelo, ambiente.producao);
// POR QUE: limite por usuário por dia, para ninguém gastar a conta da IA nem usar o detector como robô (S5)
const POR_DIA = 20;
const emCurso = new Set<string>();

deteccao.post("/:id/detectar", async (req, res) => {
  const id = req.params.id;
  if (!idSiteValido(id)) throw erro(404, "Site não encontrado.");
  const { usuario } = sessao(res);
  if (!usuario.email_verificado_em) throw erro(403, "Confirme seu e-mail antes de usar o assistente de detecção.");
  const r = await consulta<{ dominio: string | null; config: unknown }>("select dominio, config from sites where id = $1 and usuario_id = $2", [id, usuario.id]);
  const site = r.rows[0];
  if (!site) throw erro(404, "Site não encontrado.");
  if (!site.dominio) throw erro(400, "Cadastre o domínio do site antes de detectar.");
  // POR QUE: conta pela auditoria, que só some com a conta. A tabela deteccoes some junto com o site (cascade),
  // e apagar e recriar o site zeraria o limite. Toda tentativa conta, inclusive as que falham.
  const hoje = await consulta<{ n: string }>(
    "select count(*) as n from auditoria where usuario_id = $1 and acao = 'deteccao' and criado_em > now() - interval '1 day'",
    [usuario.id],
  );
  if (Number(hoje.rows[0].n) >= POR_DIA) throw erro(429, `Você já usou as ${POR_DIA} detecções de hoje. Tente amanhã.`);
  if (emCurso.has(usuario.id)) throw erro(429, "Já tem uma detecção em andamento. Espere ela terminar.");
  emCurso.add(usuario.id);
  try {
    await registrar(usuario.id, "deteccao", id);
    let ca: string | undefined;
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- POR QUE: caminho da variável DETECTOR_CA (só dev), nunca de quem usa
    if (detector.caArquivo) { try { ca = fs.readFileSync(detector.caArquivo, "utf8"); } catch { /* sem CA local */ } }
    const resultado = await detectar(site.dominio, {
      permitidos: detector.permitidos, agente: detector.agente, ca, ia, eventos: Object.keys(reacoes(normalizar(site.config))),
    });
    await consulta("insert into deteccoes (site_id, sugestoes) values ($1, $2)", [id, JSON.stringify(resultado.sugestoes)]);
    log.info("detecção feita", { site: id, paginas: resultado.paginas, sugestoes: resultado.sugestoes.length, ia: resultado.ia });
    res.json(resultado);
  } catch (e) {
    if (e instanceof SemAcesso) throw erro(400, e.message);
    throw e;
  } finally {
    emCurso.delete(usuario.id);
  }
});
