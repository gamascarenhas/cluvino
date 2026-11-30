/* App do cliente (fase 4): conta, meus sites, aparência, instalar e conta; e a tela de 390 px. */
import { expect, test } from "@playwright/test";
import { APP, contaPronta, lerEmail, novaSenha, novoEmail, tokenDoLink } from "../api/ajuda";
import { conferirTela } from "./tela";

test("criar conta, montar o Cluvino, salvar e ver na lista", async ({ page }) => {
  const email = novoEmail(), senha = novaSenha();
  await page.goto(APP);
  await expect(page).toHaveURL(/\/entrar/);
  await page.getByRole("link", { name: "Criar meu Cluvino" }).click();
  await page.getByLabel("Seu nome").fill("Ana");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("mandamos um link de confirmação")).toBeVisible();

  const { base, token } = tokenDoLink((await lerEmail(email, "Confirme")).texto, "/conta/verificar");
  await page.goto(`${base}#${token}`);
  await expect(page.getByText("E-mail confirmado.")).toBeVisible();
  // o token some da barra de endereço
  expect(page.url()).not.toContain(token);

  await page.goto(`${APP}/entrar`);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Meus sites" })).toBeVisible();

  await page.getByRole("button", { name: "Novo site" }).click();
  await expect(page).toHaveURL(/\/sites\/[23456789a-z]{8}$/);
  await page.getByLabel("Nome", { exact: true }).fill("Loja da Ana");
  await page.getByLabel("Domínio").fill("lojadaana.com.br");
  await page.locator("button.forma", { hasText: "Bolha" }).click();
  await expect(page.getByText("Mudanças não salvas")).toBeVisible();

  // o rascunho sobrevive a recarregar a página
  await page.reload();
  await expect(page.locator("button.forma", { hasText: "Bolha" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Mudanças não salvas")).toBeVisible();
  await page.getByLabel("Nome", { exact: true }).fill("Loja da Ana");
  await page.getByLabel("Domínio").fill("lojadaana.com.br");

  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText(/Salvo às/)).toBeVisible();
  await expect(page.getByText("Mudanças não salvas")).toHaveCount(0);

  await page.getByRole("link", { name: "Meus sites", exact: true }).click();
  const item = page.locator(".item-site", { hasText: "Loja da Ana" });
  await expect(item).toBeVisible();
  await expect(item).toContainText("lojadaana.com.br");
  await expect(item.locator("svg.cluvino")).toBeVisible();
  const sites = await (await page.request.get(`${APP}/api/sites`)).json();
  expect(sites[0].config.personagem.forma).toBe("bolha");

  // Instalar mostra o código com o ID do site
  await item.getByRole("link", { name: "Abrir", exact: true }).click();
  await page.getByRole("link", { name: "Instalar" }).click();
  await expect(page.locator(".cv-codigo pre").first()).toContainText(`data-site="${sites[0].id}"`);
  await page.getByRole("button", { name: "Mostrar o código com versão fixa" }).click();
  await expect(page.locator(".cv-codigo pre").nth(1)).toContainText(/integrity="sha384-[^"]+" crossorigin="anonymous"/);
  await page.getByRole("button", { name: "Verificar instalação" }).click();
  await expect(page.getByText("Ainda não vimos o Cluvino no seu site.")).toBeVisible();
});

test("duplicar e apagar site pela lista", async ({ browser }) => {
  const { ctx } = await contaPronta();
  await ctx.post("/api/sites", { data: { nome: "Original" } });
  const page = await (await browser.newContext({ storageState: await ctx.storageState(), ignoreHTTPSErrors: true })).newPage();
  await page.goto(APP);
  await page.getByRole("button", { name: "Duplicar" }).click();
  await expect(page.locator(".item-site", { hasText: "Original (cópia)" })).toBeVisible();
  await page.locator(".item-site", { hasText: "Original (cópia)" }).getByRole("button", { name: "Apagar" }).click();
  await page.getByRole("button", { name: "Apagar de vez" }).click();
  await expect(page.locator(".item-site")).toHaveCount(1);
});


test.describe("celular de 390 px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("o app não rola para o lado e nada quebra em duas linhas", async ({ browser, page }) => {
    for (const c of ["/entrar", "/criar-conta", "/esqueci"]) {
      await page.goto(`${APP}${c}`);
      await conferirTela(page, c);
    }
    const { ctx } = await contaPronta();
    const s = await (await ctx.post("/api/sites", { data: { nome: "Um nome de site bem comprido para testar", dominio: "um-dominio-bem-comprido-de-loja.com.br" } })).json();
    const logada = await (await browser.newContext({ storageState: await ctx.storageState(), ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } })).newPage();
    for (const c of ["/", `/sites/${s.id}`, `/sites/${s.id}/deteccao`, `/sites/${s.id}/instalar`, "/conta"]) {
      await logada.goto(`${APP}${c}`);
      await conferirTela(logada, c);
    }
  });
});

test("detecção: criar uma regra, trocar o mapeamento e salvar sem perder a aparência", async ({ browser }) => {
  const { ctx } = await contaPronta();
  const s = await (await ctx.post("/api/sites", { data: { nome: "Com regras", config: { personagem: { forma: "nuvem" } } } })).json();
  const page = await (await browser.newContext({ storageState: await ctx.storageState(), ignoreHTTPSErrors: true })).newPage();
  await page.goto(`${APP}/sites/${s.id}/deteccao`);
  await page.getByLabel("Quando").selectOption("aparece");
  await page.getByLabel("Seletor CSS").fill(".mensagem-erro");
  await page.getByLabel("O Cluvino reage como").selectOption("erro");
  await page.getByRole("button", { name: "Adicionar regra" }).click();
  await expect(page.getByText("Aparece .mensagem-erro")).toBeVisible();
  // seletor com código é recusado
  await page.getByLabel("Seletor CSS").fill("a{color:red}");
  await page.getByRole("button", { name: "Adicionar regra" }).click();
  await expect(page.getByText("Regra inválida")).toBeVisible();
  // tempo só chama o visitante
  await page.getByLabel("Quando").selectOption("tempo");
  await page.getByRole("button", { name: "30 s" }).click();
  await expect(page.getByLabel("O Cluvino reage como")).toBeDisabled();
  await page.getByRole("button", { name: "Adicionar regra" }).click();
  await page.getByLabel("Reação para purchase").selectOption("cupom");
  await expect(page.getByText("Mudanças não salvas")).toBeVisible();
  await page.getByRole("button", { name: "Salvar detecção" }).click();
  await expect(page.getByText("Salvo", { exact: true })).toBeVisible();

  const salvo = await (await ctx.get(`/api/sites/${s.id}`)).json();
  expect(salvo.config.personagem.forma).toBe("nuvem");
  expect(salvo.config.deteccao.regras.map((r: { gatilho: { tipo: string }; evento: string }) => `${r.gatilho.tipo}:${r.evento}`)).toEqual(["aparece:erro", "tempo:chamar"]);
  expect(salvo.config.deteccao.mapa.purchase).toBe("cupom");

  // salvar a aparência depois não apaga a detecção
  await page.getByRole("link", { name: "Aparência" }).click();
  await page.locator("button.forma", { hasText: "Bolha" }).click();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText(/Salvo às/)).toBeVisible();
  const depois = await (await ctx.get(`/api/sites/${s.id}`)).json();
  expect(depois.config.personagem.forma).toBe("bolha");
  expect(depois.config.deteccao.regras).toHaveLength(2);
});

test("criar conta, detectar, aprovar e salvar", async ({ page }) => {
  test.setTimeout(90_000);
  const email = novoEmail(), senha = novaSenha();
  await page.goto(`${APP}/criar-conta`);
  await page.getByLabel("Seu nome").fill("Bia");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Criar conta" }).click();
  const { base, token } = tokenDoLink((await lerEmail(email, "Confirme")).texto, "/conta/verificar");
  await page.goto(`${base}#${token}`);
  await expect(page.getByText("E-mail confirmado.")).toBeVisible();
  await page.goto(`${APP}/entrar`);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByRole("button", { name: "Novo site" }).click();
  await page.getByLabel("Domínio").fill(new URL(process.env.URL_LOJA!).hostname);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText(/Salvo às/)).toBeVisible();

  await page.getByRole("link", { name: "Detecção" }).click();
  await page.getByRole("button", { name: "Detectar automaticamente" }).click();
  const obrigado = page.locator(".sugestoes li", { hasText: "página de obrigado" }).first();
  await expect(obrigado).toBeVisible({ timeout: 30_000 });
  await obrigado.getByRole("button", { name: "Aprovar" }).click();
  await expect(obrigado).toContainText("Aprovada");
  const carrinho = page.locator(".sugestoes li", { hasText: "Adicionar ao carrinho" }).first();
  await carrinho.getByRole("button", { name: "Ignorar" }).click();
  await page.getByRole("button", { name: "Salvar detecção" }).click();
  await expect(page.getByText("Salvo", { exact: true })).toBeVisible();

  const sites = await (await page.request.get(`${APP}/api/sites`)).json();
  const regras = sites[0].config.deteccao.regras;
  expect(regras).toHaveLength(1);
  expect(regras[0]).toMatchObject({ gatilho: { tipo: "endereco" }, evento: "compra" });
});

test("API fora do ar na primeira carga: mostra o motivo e tenta de novo, sem tela em branco", async ({ page }) => {
  let falhas = 1;
  await page.route("**/api/eu", (rota) => falhas-- > 0
    ? rota.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ erro: "O serviço está ocupado. Tente de novo em instantes." }) })
    : rota.continue());
  await page.goto(APP);
  await expect(page.getByRole("alert")).toHaveText("O serviço está ocupado. Tente de novo em instantes.");
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page).toHaveURL(/\/entrar/);
});
