/* Criar conta, confirmar e-mail, entrar, sair e recuperar a senha.
   POR QUE: nenhuma resposta revela se um e-mail tem conta. Criar conta e "esqueci a senha" respondem igual
   e no mesmo tempo; login errado diz só "e-mail ou senha incorretos" e gasta o mesmo argon2 (S3). */
import { Router, type Request } from "express";
import { registrar } from "../auditoria";
import { consulta, transacao } from "../banco";
import { ambiente } from "../ambiente";
import { enviarDepois } from "../correio";
import { log } from "../log";
import { conferir, gerarHash, senhaNoTamanho, senhaVazada } from "../seguranca/senhas";
import { Taxa, Tentativas } from "../seguranca/limite";
import { conferirCodigo, decifrar, hashCodigoRecuperacao } from "../seguranca/totp";
import { hashToken, novoToken } from "../seguranca/tokens";
import { abrirSessao, limparCookie, sessao } from "../sessao";
import { email as validarEmail, erro, objetoOuVazio, texto } from "../validacao";

export const contas = Router();

// POR QUE: limite por IP e por e-mail, com espera crescente; o de e-mail para quem troca de IP,
// o de IP para quem testa muitos e-mails.
export const tentativasLogin = new Tentativas(5);
export const tentativasRecuperacao = new Tentativas(5);
const taxaCadastro = new Taxa(10);
const taxaEsqueci = new Taxa(5);

const ip = (req: Request) => req.ip ?? "?";
/** Roda depois de responder. POR QUE: o trabalho que só existe quando o e-mail tem conta não pode pesar no
    tempo de resposta, senão o tempo revela quem tem conta (S3). */
const depois = (oQue: string, f: () => Promise<unknown>) => {
  setImmediate(() => { f().catch((e: unknown) => log.erro(oQue, { erro: (e as Error).message })); });
};
const bloqueio = (...ms: number[]) => {
  const espera = Math.max(...ms);
  if (espera > 0) throw erro(429, "Muitas tentativas. Espere um pouco e tente de novo.", { esperaSegundos: Math.ceil(espera / 1000) });
};

/** Senha nova: tamanho e vazamentos. */
export async function validarSenhaNova(v: unknown): Promise<string> {
  if (!senhaNoTamanho(v)) throw erro(400, "A senha precisa ter de 12 a 128 caracteres.");
  if (await senhaVazada(v)) throw erro(400, "Essa senha já apareceu em vazamentos de outros sites. Escolha outra.");
  return v;
}

/** Cria um link de confirmação de e-mail (24 h) e manda para o endereço. */
export async function enviarVerificacao(usuarioId: string, para: string, emailNovo: string | null = null) {
  const token = novoToken();
  await consulta("insert into verificacoes_email (token_hash, usuario_id, expira_em, email) values ($1, $2, now() + interval '24 hours', $3)", [hashToken(token), usuarioId, emailNovo]);
  // POR QUE: o link é montado com URL_APP, nunca com o cabeçalho Host da requisição (contra envenenamento do link).
  // O token vai depois do #, então não aparece em log de servidor nem no Referer.
  enviarDepois({
    para,
    assunto: emailNovo ? "Confirme seu novo e-mail no Cluvino" : "Confirme seu e-mail no Cluvino",
    texto: `Olá!\n\nPara confirmar este e-mail no Cluvino, abra o link abaixo em até 24 horas:\n\n${ambiente.urlApp}/conta/verificar#${token}\n\nSe não foi você, ignore esta mensagem.`,
  });
}

const RESPOSTA_CADASTRO = { mensagem: "Se der para criar a conta com esse e-mail, mandamos um link de confirmação. Confira sua caixa de entrada." };

contas.post("/contas", async (req, res) => {
  if (!taxaCadastro.permitir(ip(req))) bloqueio(60_000);
  const c = objetoOuVazio(req.body);
  const nome = texto(c.nome, "o nome", 1, 80);
  const email = validarEmail(c.email);
  const senha = await validarSenhaNova(c.senha);
  const hash = await gerarHash(senha);
  const r = await consulta<{ id: string }>("insert into usuarios (nome, email, senha_hash) values ($1, $2, $3) on conflict (email) do nothing returning id", [nome, email, hash]);
  const novo = r.rows[0];
  if (novo) {
    depois("falha ao preparar a confirmação", async () => {
      await registrar(novo.id, "conta_criada");
      await enviarVerificacao(novo.id, email);
    });
  } else {
    enviarDepois({
      para: email,
      assunto: "Tentativa de criar conta no Cluvino",
      texto: `Olá!\n\nAlguém tentou criar uma conta no Cluvino com este e-mail, que já tem conta.\nSe foi você, entre em ${ambiente.urlApp} ou recupere a senha por lá.\n\nSe não foi você, ignore esta mensagem.`,
    });
  }
  res.status(202).json(RESPOSTA_CADASTRO);
});

contas.post("/contas/verificar", async (req, res) => {
  const token = objetoOuVazio(req.body).token;
  if (typeof token !== "string" || token.length > 100) throw erro(400, "Link inválido ou vencido.");
  const ok = await transacao(async (c) => {
    const r = await c.query<{ usuario_id: string; email: string | null }>(
      "update verificacoes_email set usado_em = now() where token_hash = $1 and usado_em is null and expira_em > now() returning usuario_id, email",
      [hashToken(token)],
    );
    const v = r.rows[0];
    if (!v) return false;
    if (v.email) {
      // 23505: outra conta confirmou o mesmo e-mail ao mesmo tempo; o unique decide, e o link vira inválido
      const livre = await c.query("update usuarios set email = $2, email_verificado_em = now() where id = $1 and not exists (select 1 from usuarios where email = $2) returning id", [v.usuario_id, v.email])
        .catch((e: { code?: string }) => { if (e.code === "23505") return { rowCount: 0 }; throw e; });
      if (!livre.rowCount) return false;
      await registrar(v.usuario_id, "email_trocado", undefined, c);
    } else {
      await c.query("update usuarios set email_verificado_em = coalesce(email_verificado_em, now()) where id = $1", [v.usuario_id]);
      await registrar(v.usuario_id, "email_verificado", undefined, c);
    }
    return true;
  });
  if (!ok) throw erro(400, "Link inválido ou vencido.");
  res.json({ mensagem: "E-mail confirmado." });
});

contas.post("/contas/reenviar-verificacao", async (req, res) => {
  const { usuario } = sessao(res);
  if (!taxaEsqueci.permitir(`verif:${usuario.id}`)) bloqueio(60_000);
  if (!usuario.email_verificado_em) await enviarVerificacao(usuario.id, usuario.email);
  res.status(202).json({ mensagem: "Mandamos um novo link de confirmação." });
});

contas.post("/sessao", async (req, res) => {
  const c = objetoOuVazio(req.body);
  const email = typeof c.email === "string" ? c.email.trim().toLowerCase().slice(0, 254) : "";
  const chaveIp = `ip:${ip(req)}`, chaveEmail = `email:${email}`;
  bloqueio(tentativasLogin.espera(chaveIp), tentativasLogin.espera(chaveEmail));
  const senha = typeof c.senha === "string" ? c.senha.slice(0, 200) : "";

  const r = await consulta<{ id: string; senha_hash: string; totp_segredo: string | null; totp_ligado_em: Date | null; totp_ultimo_passo: string | null }>(
    "select id, senha_hash, totp_segredo, totp_ligado_em, totp_ultimo_passo from usuarios where email = $1",
    [email],
  );
  const u = r.rows[0];
  const ok = await conferir(senha, u?.senha_hash ?? null);
  const falhou = async (mensagem: string) => {
    tentativasLogin.falhou(chaveIp);
    tentativasLogin.falhou(chaveEmail);
    if (u) await registrar(u.id, "falha_login");
    throw erro(401, mensagem);
  };
  if (!u || !ok) return falhou("E-mail ou senha incorretos.");

  if (u.totp_ligado_em && u.totp_segredo) {
    if (typeof c.codigo === "string" && c.codigo) {
      const passo = conferirCodigo(decifrar(u.totp_segredo), c.codigo.trim(), u.totp_ultimo_passo === null ? null : Number(u.totp_ultimo_passo));
      if (passo === null) return falhou("Código incorreto.");
      // POR QUE: confere e grava num passo só; dois logins paralelos com o mesmo código não passam os dois
      const gravou = await consulta("update usuarios set totp_ultimo_passo = $2 where id = $1 and (totp_ultimo_passo is null or totp_ultimo_passo < $2)", [u.id, passo]);
      if (!gravou.rowCount) return falhou("Código incorreto.");
    } else if (typeof c.codigoRecuperacao === "string" && c.codigoRecuperacao) {
      const usado = await consulta(
        "update codigos_2fa set usado_em = now() where codigo_hash = $1 and usuario_id = $2 and usado_em is null returning codigo_hash",
        [hashCodigoRecuperacao(c.codigoRecuperacao.slice(0, 20)), u.id],
      );
      if (!usado.rowCount) return falhou("Código de recuperação incorreto.");
      await registrar(u.id, "2fa_codigo_recuperacao");
    } else {
      // senha certa, falta o segundo fator: não conta como falha
      throw erro(401, "Digite o código do seu aplicativo autenticador.", { precisa2fa: true });
    }
  }

  tentativasLogin.acertou(chaveIp);
  tentativasLogin.acertou(chaveEmail);
  await abrirSessao(res, u.id, req.get("user-agent"));
  await registrar(u.id, "login");
  res.json({ mensagem: "Pronto, você entrou." });
});

contas.delete("/sessao", async (_req, res) => {
  const s = res.locals.sessao as { idHash: string; usuario: { id: string } } | undefined;
  if (s) {
    await consulta("delete from sessoes where id = $1", [s.idHash]);
    await registrar(s.usuario.id, "sair");
  }
  limparCookie(res);
  res.status(204).end();
});

const RESPOSTA_ESQUECI = { mensagem: "Se esse e-mail tiver conta, mandamos um link para criar uma senha nova. Ele vale por 30 minutos." };

contas.post("/senha/esqueci", async (req, res) => {
  if (!taxaEsqueci.permitir(`ip:${ip(req)}`)) bloqueio(60_000);
  const email = validarEmail(objetoOuVazio(req.body).email);
  if (!taxaEsqueci.permitir(`email:${email}`)) { res.status(202).json(RESPOSTA_ESQUECI); return; }
  depois("falha ao preparar a recuperação", async () => {
    const r = await consulta<{ id: string }>("select id from usuarios where email = $1 and senha_hash <> '!'", [email]);
    const u = r.rows[0];
    if (!u) return;
    const token = novoToken();
    await transacao(async (c) => {
      // POR QUE: pedir um link novo invalida os anteriores
      await c.query("delete from recuperacoes where usuario_id = $1", [u.id]);
      await c.query("insert into recuperacoes (token_hash, usuario_id, expira_em) values ($1, $2, now() + interval '30 minutes')", [hashToken(token), u.id]);
      await registrar(u.id, "recuperacao_pedida", undefined, c);
    });
    // POR QUE: link montado com URL_APP; um Host falso na requisição não muda para onde o link aponta.
    enviarDepois({
      para: email,
      assunto: "Crie uma senha nova no Cluvino",
      texto: `Olá!\n\nPara criar uma senha nova no Cluvino, abra o link abaixo em até 30 minutos:\n\n${ambiente.urlApp}/conta/nova-senha#${token}\n\nO link vale uma vez só. Se não foi você, ignore esta mensagem: sua senha continua a mesma.`,
    });
  });
  res.status(202).json(RESPOSTA_ESQUECI);
});

contas.post("/senha/nova", async (req, res) => {
  const chave = `ip:${ip(req)}`;
  bloqueio(tentativasRecuperacao.espera(chave));
  const c = objetoOuVazio(req.body);
  const senha = await validarSenhaNova(c.senha);
  if (typeof c.token !== "string" || c.token.length > 100) { tentativasRecuperacao.falhou(chave); throw erro(400, "Link inválido ou vencido."); }
  const hash = await gerarHash(senha);
  const usuarioId = await transacao(async (t) => {
    const r = await t.query<{ usuario_id: string }>(
      "update recuperacoes set usado_em = now() where token_hash = $1 and usado_em is null and expira_em > now() returning usuario_id",
      [hashToken(c.token as string)],
    );
    const id = r.rows[0]?.usuario_id;
    if (!id) return null;
    // o link chegou pelo e-mail, então o e-mail está confirmado
    await t.query("update usuarios set senha_hash = $2, email_verificado_em = coalesce(email_verificado_em, now()) where id = $1", [id, hash]);
    // POR QUE: recuperar a senha derruba todas as sessões, inclusive as de quem tinha a senha antiga
    await t.query("delete from sessoes where usuario_id = $1", [id]);
    await t.query("delete from recuperacoes where usuario_id = $1", [id]);
    await registrar(id, "recuperacao_feita", undefined, t);
    return id;
  });
  if (!usuarioId) { tentativasRecuperacao.falhou(chave); throw erro(400, "Link inválido ou vencido."); }
  tentativasRecuperacao.acertou(chave);
  res.json({ mensagem: "Senha nova criada. Entre com ela." });
});
