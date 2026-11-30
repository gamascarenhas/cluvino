/* Contas, sessões, senha, recuperação, 2FA e LGPD (seção 14 e S11). */
import { expect, test } from "@playwright/test";
import { APP, contaPronta, contarEmails, contexto, cookieSessao, direto, lerEmail, novaSenha, novoEmail, tokenDoLink, totp } from "./ajuda";

test("criar conta, confirmar o e-mail e entrar", async () => {
  const email = novoEmail(), senha = novaSenha();
  const d = await direto();
  const r = await d.post("/api/contas", { data: { nome: "Ana", email, senha } });
  expect(r.status()).toBe(202);
  const { texto } = await lerEmail(email, "Confirme");
  // o link é montado com URL_APP e o token vai depois do #
  const { base, token } = tokenDoLink(texto, "/conta/verificar");
  expect(base).toBe(`${APP}/conta/verificar`);
  expect((await d.post("/api/contas/verificar", { data: { token } })).status()).toBe(200);
  // link de uso único
  expect((await d.post("/api/contas/verificar", { data: { token } })).status()).toBe(400);

  const ctx = await contexto();
  expect((await ctx.post("/api/sessao", { data: { email, senha } })).status()).toBe(200);
  const eu = await (await ctx.get("/api/eu")).json();
  expect(eu).toMatchObject({ nome: "Ana", email, emailVerificado: true, doisFatores: false });
});

test("criar conta com e-mail que já existe responde igual e não revela nada", async () => {
  const { email } = await contaPronta();
  const d = await direto();
  const nova = await d.post("/api/contas", { data: { nome: "Outro", email: novoEmail(), senha: novaSenha() } });
  const repetida = await d.post("/api/contas", { data: { nome: "Outro", email, senha: novaSenha() } });
  expect(repetida.status()).toBe(nova.status());
  expect(await repetida.json()).toEqual(await nova.json());
  await lerEmail(email, "Tentativa de criar conta");
});

test("senha curta, longa demais ou vazada é recusada", async () => {
  const d = await direto();
  const tentar = (senha: string) => d.post("/api/contas", { data: { nome: "X", email: novoEmail(), senha } });
  expect((await tentar("curta1234")).status()).toBe(400);
  expect((await tentar("a".repeat(129))).status()).toBe(400);
  const vazada = await tentar("password123456");
  expect(vazada.status()).toBe(400);
  expect((await vazada.json()).erro).toContain("vazamentos");
});

test("login errado responde igual para e-mail inexistente e senha errada", async () => {
  const { email } = await contaPronta();
  const d = await direto();
  const a = await d.post("/api/sessao", { data: { email, senha: "senha-errada-1234" } });
  const b = await d.post("/api/sessao", { data: { email: novoEmail(), senha: "senha-errada-1234" } });
  expect(a.status()).toBe(401);
  expect(b.status()).toBe(401);
  expect((await a.json()).erro).toBe((await b.json()).erro);
});

test("limite de tentativas bloqueia o atacante sem bloquear outro IP", async () => {
  const vitima = await contaPronta();
  const atacante = await direto();
  for (let i = 0; i < 5; i++) expect((await atacante.post("/api/sessao", { data: { email: novoEmail(), senha: "errada-123456" } })).status()).toBe(401);
  const bloqueado = await atacante.post("/api/sessao", { data: { email: novoEmail(), senha: "errada-123456" } });
  expect(bloqueado.status()).toBe(429);
  expect(Number(bloqueado.headers()["retry-after"])).toBeGreaterThan(0);
  // outro IP, outro e-mail: segue normal
  const outro = await direto();
  expect((await outro.post("/api/sessao", { data: { email: vitima.email, senha: vitima.senha } })).status()).toBe(200);
});

test("limite por e-mail vale mesmo trocando de IP, e é temporário", async () => {
  const { email } = await contaPronta();
  for (let i = 0; i < 5; i++) await (await direto()).post("/api/sessao", { data: { email, senha: "errada-123456" } });
  const r = await (await direto()).post("/api/sessao", { data: { email, senha: "errada-123456" } });
  expect(r.status()).toBe(429);
  expect(Number(r.headers()["retry-after"])).toBeLessThanOrEqual(15 * 60);
});

test("cookie de sessão com os atributos certos e ID novo a cada login", async () => {
  const { email, senha } = await contaPronta();
  const ctx = await contexto();
  const r1 = await ctx.post("/api/sessao", { data: { email, senha } });
  const sc = r1.headers()["set-cookie"];
  expect(sc).toMatch(/^__Host-sessao=[\w-]{40,}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=\d+$/);
  expect(sc).not.toMatch(/Domain=/i);
  const r2 = await ctx.post("/api/sessao", { data: { email, senha } });
  expect(cookieSessao(r2.headers()["set-cookie"])).not.toBe(cookieSessao(sc));
});

test("trocar a senha pede a atual e derruba as outras sessões", async () => {
  const { ctx: a, email, senha } = await contaPronta();
  const b = await contexto();
  expect((await b.post("/api/sessao", { data: { email, senha } })).status()).toBe(200);
  const nova = novaSenha();
  expect((await a.put("/api/eu/senha", { data: { senhaAtual: "errada-123456", novaSenha: nova } })).status()).toBe(403);
  expect((await a.put("/api/eu/senha", { data: { senhaAtual: senha, novaSenha: nova } })).status()).toBe(200);
  expect((await a.get("/api/eu")).status()).toBe(200);
  expect((await b.get("/api/eu")).status()).toBe(401);
});

test("recuperação: link com URL_APP mesmo com Host falso, uso único, e o novo invalida o antigo", async () => {
  const { email } = await contaPronta();
  const d = await direto();
  // POR QUE: Host falso não pode mudar para onde o link aponta (envenenamento do link)
  expect((await d.post("/api/senha/esqueci", { data: { email }, headers: { Host: "atacante.exemplo" } })).status()).toBe(202);
  const primeiro = tokenDoLink((await lerEmail(email, "senha nova")).texto, "/conta/nova-senha");
  expect(primeiro.base).toBe(`${APP}/conta/nova-senha`);
  expect((await d.post("/api/senha/esqueci", { data: { email } })).status()).toBe(202);
  const segundo = tokenDoLink((await lerEmail(email, "senha nova", 1)).texto, "/conta/nova-senha");
  expect(segundo.token).not.toBe(primeiro.token);

  const nova = novaSenha();
  expect((await d.post("/api/senha/nova", { data: { token: primeiro.token, senha: nova } })).status()).toBe(400);
  expect((await d.post("/api/senha/nova", { data: { token: segundo.token, senha: nova } })).status()).toBe(200);
  expect((await d.post("/api/senha/nova", { data: { token: segundo.token, senha: novaSenha() } })).status()).toBe(400);
  const ctx = await contexto();
  expect((await ctx.post("/api/sessao", { data: { email, senha: nova } })).status()).toBe(200);
});

test("esqueci a senha responde igual para e-mail sem conta", async () => {
  const d = await direto();
  const semConta = novoEmail();
  const { email } = await contaPronta();
  const a = await d.post("/api/senha/esqueci", { data: { email } });
  const b = await d.post("/api/senha/esqueci", { data: { email: semConta } });
  expect(a.status()).toBe(b.status());
  expect(await a.json()).toEqual(await b.json());
  await new Promise((ok) => setTimeout(ok, 1000));
  expect(await contarEmails(semConta)).toBe(0);
});

test("recuperar a senha derruba todas as sessões", async () => {
  const { ctx, email } = await contaPronta();
  const d = await direto();
  await d.post("/api/senha/esqueci", { data: { email } });
  const { token } = tokenDoLink((await lerEmail(email, "senha nova")).texto, "/conta/nova-senha");
  expect((await d.post("/api/senha/nova", { data: { token, senha: novaSenha() } })).status()).toBe(200);
  expect((await ctx.get("/api/eu")).status()).toBe(401);
});

test("2FA por TOTP: ligar, entrar com código e com código de recuperação de uso único", async () => {
  const { ctx, email, senha } = await contaPronta();
  const outra = await contexto();
  await outra.post("/api/sessao", { data: { email, senha } });
  const { segredo, uri } = await (await ctx.post("/api/2fa/iniciar")).json();
  expect(uri).toContain("otpauth://totp/");
  // sem a senha atual, uma sessão roubada não liga o 2FA
  expect((await ctx.post("/api/2fa/ligar", { data: { codigo: totp(segredo) } })).status()).toBe(403);
  expect((await ctx.post("/api/2fa/ligar", { data: { codigo: "000000", senhaAtual: senha } })).status()).toBe(400);
  const ligou = await ctx.post("/api/2fa/ligar", { data: { codigo: totp(segredo), senhaAtual: senha } });
  expect(ligou.status()).toBe(200);
  const { codigosRecuperacao } = await ligou.json();
  expect(codigosRecuperacao).toHaveLength(10);
  // ligar o 2FA derruba as outras sessões
  expect((await outra.get("/api/eu")).status()).toBe(401);

  const nova = await contexto();
  const semCodigo = await nova.post("/api/sessao", { data: { email, senha } });
  expect(semCodigo.status()).toBe(401);
  expect((await semCodigo.json()).precisa2fa).toBe(true);
  // o código do passo seguinte vale; o mesmo código não vale duas vezes
  const codigo = totp(segredo, Math.floor(Date.now() / 30000) + 1);
  expect((await nova.post("/api/sessao", { data: { email, senha, codigo } })).status()).toBe(200);
  expect((await (await contexto()).post("/api/sessao", { data: { email, senha, codigo } })).status()).toBe(401);

  const rec = await contexto();
  expect((await rec.post("/api/sessao", { data: { email, senha, codigoRecuperacao: codigosRecuperacao[0] } })).status()).toBe(200);
  expect((await (await contexto()).post("/api/sessao", { data: { email, senha, codigoRecuperacao: codigosRecuperacao[0] } })).status()).toBe(401);

  // desligar pede a senha
  expect((await rec.delete("/api/2fa", { data: { senhaAtual: "errada-123456" } })).status()).toBe(403);
  expect((await rec.delete("/api/2fa", { data: { senhaAtual: senha } })).status()).toBe(200);
  expect((await (await contexto()).post("/api/sessao", { data: { email, senha } })).status()).toBe(200);
});

test("conta com e-mail não confirmado não liga o 2FA", async () => {
  const email = novoEmail(), senha = novaSenha();
  const d = await direto();
  expect((await d.post("/api/contas", { data: { nome: "Teste", email, senha } })).status()).toBe(202);
  const ctx = await contexto();
  expect((await ctx.post("/api/sessao", { data: { email, senha } })).status()).toBe(200);
  expect((await ctx.post("/api/2fa/iniciar")).status()).toBe(403);
  expect((await ctx.post("/api/2fa/ligar", { data: { codigo: "123456", senhaAtual: senha } })).status()).toBe(403);
});

test("sessões ativas: listar e encerrar outra", async () => {
  const { ctx, email, senha } = await contaPronta();
  const outra = await contexto();
  await outra.post("/api/sessao", { data: { email, senha } });
  const lista = await (await ctx.get("/api/sessoes")).json();
  expect(lista).toHaveLength(2);
  const alheia = lista.find((s: { atual: boolean }) => !s.atual);
  expect((await ctx.delete(`/api/sessoes/${alheia.id}`)).status()).toBe(204);
  expect((await outra.get("/api/eu")).status()).toBe(401);
  expect((await ctx.get("/api/eu")).status()).toBe(200);
});

test("sair encerra a sessão", async () => {
  const { ctx } = await contaPronta();
  expect((await ctx.delete("/api/sessao")).status()).toBe(204);
  expect((await ctx.get("/api/eu")).status()).toBe(401);
});

test("atividade recente registra login e falha de login", async () => {
  const { ctx, email } = await contaPronta();
  await (await direto()).post("/api/sessao", { data: { email, senha: "errada-123456" } });
  const acoes = (await (await ctx.get("/api/atividade")).json()).map((a: { acao: string }) => a.acao);
  expect(acoes).toEqual(expect.arrayContaining(["login", "falha_login", "email_verificado", "conta_criada"]));
});

test("baixar meus dados e apagar a conta com a senha", async () => {
  const { ctx, email, senha } = await contaPronta();
  await ctx.post("/api/sites", { data: { nome: "Loja", dominio: "loja.exemplo.com.br" } });
  const dados = await ctx.get("/api/eu/dados");
  expect(dados.headers()["content-disposition"]).toContain("attachment");
  const j = await dados.json();
  expect(j.conta.email).toBe(email);
  expect(j.sites).toHaveLength(1);
  expect(JSON.stringify(j)).not.toMatch(/senha_hash|argon2|totp_segredo/);

  expect((await ctx.delete("/api/eu", { data: { senhaAtual: "errada-123456" } })).status()).toBe(403);
  expect((await ctx.delete("/api/eu", { data: { senhaAtual: senha } })).status()).toBe(204);
  expect((await (await contexto()).post("/api/sessao", { data: { email, senha } })).status()).toBe(401);
});

test("trocar e-mail pede a senha e só vale depois de confirmar o novo", async () => {
  const { ctx, email, senha } = await contaPronta();
  const novo = novoEmail();
  expect((await ctx.put("/api/eu", { data: { email: novo, senhaAtual: "errada-123456" } })).status()).toBe(403);
  expect((await ctx.put("/api/eu", { data: { email: novo, senhaAtual: senha } })).status()).toBe(200);
  expect((await (await ctx.get("/api/eu")).json()).email).toBe(email);
  const { token } = tokenDoLink((await lerEmail(novo, "novo e-mail")).texto, "/conta/verificar");
  expect((await (await direto()).post("/api/contas/verificar", { data: { token } })).status()).toBe(200);
  expect((await (await ctx.get("/api/eu")).json()).email).toBe(novo);
});
