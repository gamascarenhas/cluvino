/* Conta logada: dados, troca de e-mail e senha, 2FA, sessões ativas, atividade, baixar dados e apagar a conta.
   POR QUE: ações sensíveis (trocar e-mail, trocar senha, desligar o 2FA, apagar a conta) pedem a senha atual
   de novo. Uma sessão roubada não basta para tomar a conta de vez (S3). */
import { Router } from "express";
import { registrar } from "../auditoria";
import { consulta, transacao } from "../banco";
import { enviarDepois } from "../correio";
import { conferir, gerarHash } from "../seguranca/senhas";
import { Tentativas } from "../seguranca/limite";
import { cifrar, conferirCodigo, decifrar, hashCodigoRecuperacao, novoSegredo, novosCodigosRecuperacao, uriOtpauth } from "../seguranca/totp";
import { limparCookie, sessao } from "../sessao";
import { email as validarEmail, erro, objetoOuVazio, texto } from "../validacao";
import { enviarVerificacao, validarSenhaNova } from "./contas";

export const conta = Router();
const tentativasSenha = new Tentativas(5);
const tentativas2fa = new Tentativas(5);

/** Confere a senha atual, com limite de tentativas por usuário. */
async function exigirSenha(usuarioId: string, senha: unknown) {
  const chave = `u:${usuarioId}`;
  const espera = tentativasSenha.espera(chave);
  if (espera > 0) throw erro(429, "Muitas tentativas. Espere um pouco e tente de novo.", { esperaSegundos: Math.ceil(espera / 1000) });
  const r = await consulta<{ senha_hash: string }>("select senha_hash from usuarios where id = $1", [usuarioId]);
  if (!(await conferir(typeof senha === "string" ? senha.slice(0, 200) : "", r.rows[0]?.senha_hash ?? null))) {
    tentativasSenha.falhou(chave);
    throw erro(403, "Senha atual incorreta.");
  }
  tentativasSenha.acertou(chave);
}

const publico = (u: { nome: string; email: string; email_verificado_em: Date | null; totp_ligado_em: Date | null; criado_em: Date }) => ({
  nome: u.nome, email: u.email, emailVerificado: !!u.email_verificado_em, doisFatores: !!u.totp_ligado_em, criadoEm: u.criado_em,
});

conta.get("/eu", (_req, res) => { res.json(publico(sessao(res).usuario)); });

conta.put("/eu", async (req, res) => {
  const { usuario } = sessao(res);
  const c = objetoOuVazio(req.body);
  let mensagem = "Dados salvos.";
  if (c.nome !== undefined) await consulta("update usuarios set nome = $2 where id = $1", [usuario.id, texto(c.nome, "o nome", 1, 80)]);
  if (c.email !== undefined) {
    const novo = validarEmail(c.email);
    if (novo !== usuario.email) {
      await exigirSenha(usuario.id, c.senhaAtual);
      // o e-mail só muda quando o novo endereço for confirmado; o antigo recebe um aviso
      await enviarVerificacao(usuario.id, novo, novo);
      enviarDepois({ para: usuario.email, assunto: "Pedido de troca de e-mail no Cluvino", texto: "Olá!\n\nPediram para trocar o e-mail da sua conta no Cluvino. A troca só vale depois de confirmada no endereço novo.\nSe não foi você, troque sua senha agora." });
      mensagem = "Mandamos um link para o e-mail novo. A troca vale quando você confirmar.";
    }
  }
  res.json({ mensagem });
});

conta.put("/eu/senha", async (req, res) => {
  const s = sessao(res);
  const c = objetoOuVazio(req.body);
  await exigirSenha(s.usuario.id, c.senhaAtual);
  const hash = await gerarHash(await validarSenhaNova(c.novaSenha));
  await transacao(async (t) => {
    await t.query("update usuarios set senha_hash = $2 where id = $1", [s.usuario.id, hash]);
    // POR QUE: trocar a senha derruba todas as outras sessões
    await t.query("delete from sessoes where usuario_id = $1 and id <> $2", [s.usuario.id, s.idHash]);
    await t.query("delete from recuperacoes where usuario_id = $1", [s.usuario.id]);
    await registrar(s.usuario.id, "senha_trocada", undefined, t);
  });
  enviarDepois({ para: s.usuario.email, assunto: "Sua senha do Cluvino mudou", texto: "Olá!\n\nA senha da sua conta no Cluvino acabou de ser trocada. Se não foi você, recupere a senha agora." });
  res.json({ mensagem: "Senha trocada. As outras sessões foram encerradas." });
});

/* ---------- 2FA ---------- */

/* POR QUE: só com e-mail confirmado. Sem isso, quem cria antes uma conta com o e-mail de outra pessoa liga o 2FA
   nela, e o dono, depois de recuperar a senha pelo e-mail, continua sem conseguir entrar (S3). */
const exigirEmailConfirmado = (u: { email_verificado_em: Date | null }) => {
  if (!u.email_verificado_em) throw erro(403, "Confirme seu e-mail antes de ligar o segundo fator.");
};

conta.post("/2fa/iniciar", async (_req, res) => {
  const { usuario } = sessao(res);
  if (usuario.totp_ligado_em) throw erro(409, "O segundo fator já está ligado.");
  exigirEmailConfirmado(usuario);
  const segredo = novoSegredo();
  await consulta("update usuarios set totp_segredo = $2, totp_ultimo_passo = null where id = $1", [usuario.id, cifrar(segredo)]);
  res.json({ segredo, uri: uriOtpauth(segredo, usuario.email) });
});

conta.post("/2fa/ligar", async (req, res) => {
  const s = sessao(res);
  if (s.usuario.totp_ligado_em) throw erro(409, "O segundo fator já está ligado.");
  exigirEmailConfirmado(s.usuario);
  // POR QUE: ligar o 2FA derruba as outras sessões; sem a senha, uma sessão roubada trancaria o dono fora (S3)
  await exigirSenha(s.usuario.id, objetoOuVazio(req.body).senhaAtual);
  const chave = `u:${s.usuario.id}`;
  const espera = tentativas2fa.espera(chave);
  if (espera > 0) throw erro(429, "Muitas tentativas. Espere um pouco e tente de novo.", { esperaSegundos: Math.ceil(espera / 1000) });
  const r = await consulta<{ totp_segredo: string | null }>("select totp_segredo from usuarios where id = $1", [s.usuario.id]);
  const cifrado = r.rows[0]?.totp_segredo;
  if (!cifrado) throw erro(400, "Comece a configuração do segundo fator de novo.");
  const codigo = objetoOuVazio(req.body).codigo;
  const passo = conferirCodigo(decifrar(cifrado), typeof codigo === "string" ? codigo.trim() : "", null);
  if (passo === null) { tentativas2fa.falhou(chave); throw erro(400, "Código incorreto. Confira o horário do celular e tente de novo."); }
  tentativas2fa.acertou(chave);
  const codigos = novosCodigosRecuperacao();
  await transacao(async (t) => {
    await t.query("update usuarios set totp_ligado_em = now(), totp_ultimo_passo = $2 where id = $1", [s.usuario.id, passo]);
    await t.query("delete from codigos_2fa where usuario_id = $1", [s.usuario.id]);
    for (const c of codigos) await t.query("insert into codigos_2fa (codigo_hash, usuario_id) values ($1, $2)", [hashCodigoRecuperacao(c), s.usuario.id]);
    // POR QUE: ligar o 2FA derruba as outras sessões
    await t.query("delete from sessoes where usuario_id = $1 and id <> $2", [s.usuario.id, s.idHash]);
    await registrar(s.usuario.id, "2fa_ligado", undefined, t);
  });
  res.json({ mensagem: "Segundo fator ligado. Guarde os códigos de recuperação: cada um vale uma vez.", codigosRecuperacao: codigos });
});

conta.delete("/2fa", async (req, res) => {
  const s = sessao(res);
  await exigirSenha(s.usuario.id, objetoOuVazio(req.body).senhaAtual);
  await transacao(async (t) => {
    await t.query("update usuarios set totp_segredo = null, totp_ligado_em = null, totp_ultimo_passo = null where id = $1", [s.usuario.id]);
    await t.query("delete from codigos_2fa where usuario_id = $1", [s.usuario.id]);
    await t.query("delete from sessoes where usuario_id = $1 and id <> $2", [s.usuario.id, s.idHash]);
    await registrar(s.usuario.id, "2fa_desligado", undefined, t);
  });
  res.json({ mensagem: "Segundo fator desligado. As outras sessões foram encerradas." });
});

/* ---------- sessões e atividade ---------- */

conta.get("/sessoes", async (_req, res) => {
  const s = sessao(res);
  const r = await consulta<{ ref: string; agente: string | null; criado_em: Date; usado_em: Date }>(
    "select ref, agente, criado_em, usado_em from sessoes where usuario_id = $1 and expira_em > now() order by usado_em desc",
    [s.usuario.id],
  );
  res.json(r.rows.map((x) => ({ id: x.ref, agente: x.agente, criadaEm: x.criado_em, usadaEm: x.usado_em, atual: x.ref === s.ref })));
});

conta.delete("/sessoes/:ref", async (req, res) => {
  const s = sessao(res);
  const ref = req.params.ref;
  if (!/^[0-9a-f-]{36}$/.test(ref)) throw erro(404, "Sessão não encontrada.");
  const r = await consulta("delete from sessoes where ref = $1 and usuario_id = $2", [ref, s.usuario.id]);
  if (!r.rowCount) throw erro(404, "Sessão não encontrada.");
  await registrar(s.usuario.id, "sessao_encerrada");
  if (ref === s.ref) limparCookie(res);
  res.status(204).end();
});

conta.get("/atividade", async (_req, res) => {
  const r = await consulta<{ acao: string; detalhe: string | null; criado_em: Date }>(
    "select acao, detalhe, criado_em from auditoria where usuario_id = $1 order by criado_em desc limit 50",
    [sessao(res).usuario.id],
  );
  res.json(r.rows.map((x) => ({ acao: x.acao, detalhe: x.detalhe, em: x.criado_em })));
});

/* ---------- LGPD: baixar meus dados e apagar a conta (S10) ---------- */

conta.get("/eu/dados", async (_req, res) => {
  const { usuario } = sessao(res);
  const [sites, atividade, sessoes] = await Promise.all([
    consulta("select id, nome, dominio, config, visto_em, criado_em, atualizado_em from sites where usuario_id = $1 order by criado_em", [usuario.id]),
    consulta("select acao, detalhe, criado_em from auditoria where usuario_id = $1 order by criado_em", [usuario.id]),
    consulta("select agente, criado_em, usado_em from sessoes where usuario_id = $1", [usuario.id]),
  ]);
  await registrar(usuario.id, "dados_baixados");
  res.attachment("meus-dados-cluvino.json").json({ conta: publico(usuario), sites: sites.rows, atividade: atividade.rows, sessoes: sessoes.rows });
});

conta.delete("/eu", async (req, res) => {
  const { usuario } = sessao(res);
  await exigirSenha(usuario.id, objetoOuVazio(req.body).senhaAtual);
  // tudo em cascata: sessões, tokens, sites, detecções e auditoria
  await consulta("delete from usuarios where id = $1", [usuario.id]);
  limparCookie(res);
  enviarDepois({ para: usuario.email, assunto: "Sua conta do Cluvino foi apagada", texto: "Olá!\n\nSua conta e todos os seus sites no Cluvino foram apagados. Até logo!" });
  res.status(204).end();
});
