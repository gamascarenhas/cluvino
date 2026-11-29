/* Linha de base visual das animações (seção 2 de projeto/ESPECIFICACAO.md).

   Grava cada humor e cada evento em três instantes (0, 300 e 1200 ms depois do comando),
   em computador e celular, capturando só a região do widget.

   Para as capturas serem iguais a cada execução:
   - o relógio é o falso do Playwright (Date, setTimeout, requestAnimationFrame, performance.now);
   - o Math.random tem semente fixa;
   - as animações da Web Animations API e as transições CSS, que o relógio falso não controla,
     ficam pausadas e são posicionadas pelo relógio falso (veja RELOGIO_ANIMACOES), com a linha
     do tempo de animações do Chromium parada pelo CDP.
   Nada disso muda o código do widget: só o ambiente do teste.

   PREFIXO: "cluvino" (padrão); "mascote" para rodar contra o build do zip original. */
import { test, expect, type Page } from "@playwright/test";

const PREFIXO = process.env.PREFIXO ?? "cluvino";

// Copiados de src/nucleo/Mascote.tsx (HUMORES) e src/config/eventos.ts (EVENTOS_PADRAO) do zip.
const HUMORES = ["normal", "feliz", "pulando", "agradecido", "chamando", "atento", "digitando", "pensativo", "confuso", "cumplice", "surpreso", "triste", "sonolento"];
const EVENTOS = ["compra", "carrinho", "cupom", "erro", "semResultado", "duvida", "novidade", "chamar", "ouvindo", "respondendo", "respondeu"];
const INSTANTES = [0, 300, 1200];
const INICIO = new Date("2026-01-01T12:00:00Z");

const RELOGIO_ANIMACOES = ([prefixo, inicio0]: [string, number]) => {
  // O performance.now() falso começa com um deslocamento que varia a cada execução, e a fase dos
  // quadros do requestAnimationFrame vem dele. Os dois passam a sair do Date.now() falso, que é exato.
  performance.now = () => Date.now() - inicio0;
  const espera = window.setTimeout;
  window.requestAnimationFrame = (f) => espera(() => f(performance.now()), 16 - (Date.now() % 16) || 16);
  window.cancelAnimationFrame = (id) => window.clearTimeout(id);

  // Math.random com semente (mulberry32)
  let s = 20260101;
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const inicio = new Map<Animation, number>();
  const registrar = (a: Animation) => {
    if (inicio.has(a)) return;
    a.pause();
    inicio.set(a, performance.now());
  };
  const animar = Element.prototype.animate;
  Element.prototype.animate = function (this: Element, ...args: Parameters<Element["animate"]>) {
    const a = animar.apply(this, args);
    registrar(a);
    ligar();
    return a;
  };
  const sincronizar = () => {
    const raiz = document.querySelector(`${prefixo}-widget`)?.shadowRoot;
    // transições CSS aparecem aqui na primeira vez que são vistas
    [...document.getAnimations(), ...(raiz?.getAnimations() ?? [])].forEach(registrar);
    const agora = performance.now();
    for (const [a, t0] of inicio) {
      if (a.playState === "idle") { inicio.delete(a); continue; }
      const fim = a.effect?.getComputedTiming().endTime;
      const t = agora - t0;
      if (typeof fim === "number" && t >= fim) { a.finish(); inicio.delete(a); } else a.currentTime = t;
    }
  };
  let ligado = false;
  const ligar = () => {
    if (ligado) return;
    ligado = true;
    const quadro = () => { sincronizar(); requestAnimationFrame(quadro); };
    requestAnimationFrame(quadro);
  };
  (window as unknown as { __sincronizar: () => void }).__sincronizar = () => { ligar(); sincronizar(); };
};

async function abrir(page: Page) {
  await page.clock.install({ time: INICIO });
  await page.clock.pauseAt(new Date(INICIO.getTime() + 1000));
  await page.addInitScript(RELOGIO_ANIMACOES, [PREFIXO, INICIO.getTime()] as [string, number]);
  // Congela a linha do tempo de animações do Chromium: nenhuma animação ou transição anda no
  // relógio real; só o __sincronizar as move, pelo relógio falso.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 0 });
  // O documento novo roda alguns ms com o relógio falso solto antes de o pauseAt valer nele.
  // O script do widget fica preso até o relógio parar, para ele montar sempre no mesmo instante.
  let soltar!: () => void;
  const parado = new Promise<void>((r) => (soltar = r));
  await page.route(`**/v1/${PREFIXO}.js`, async (rota) => { await parado; await rota.continue(); });
  await page.goto("/exemplo-loja.html", { waitUntil: "commit" });
  await expect.poll(() => page.evaluate(() => Date.now())).toBe(INICIO.getTime() + 1000);
  soltar();
  const caixa = page.locator(`.${PREFIXO}-caixa`);
  await expect(caixa).toBeVisible();
  await page.evaluate(() => (window as unknown as { __sincronizar: () => void }).__sincronizar());
  await page.clock.runFor(1000); // entrada e efeitos iniciais
  // região do widget: a caixa em repouso, com folga para pulos, chapéu e balões
  const b = (await caixa.boundingBox())!;
  const v = page.viewportSize()!;
  const x = Math.max(0, Math.floor(b.x - b.width * 0.6));
  const y = Math.max(0, Math.floor(b.y - b.height * 0.8));
  return { x, y, width: Math.min(v.width, Math.ceil(b.x + b.width * 1.6)) - x, height: Math.min(v.height, Math.ceil(b.y + b.height * 1.2)) - y };
}

const casos = [...HUMORES.map((n) => ["humor", n] as const), ...EVENTOS.map((n) => ["evento", n] as const)];

for (const [tipo, nome] of casos) {
  test(`${tipo} ${nome}`, async ({ page }, info) => {
    const clip = await abrir(page);
    await page.evaluate(([p, t, n]) => (window as unknown as Record<string, (...a: string[]) => void>)[p](t, n), [PREFIXO, tipo, nome]);
    let antes = 0;
    for (const ms of INSTANTES) {
      await page.clock.runFor(ms - antes);
      antes = ms;
      await page.evaluate(() => (window as unknown as { __sincronizar: () => void }).__sincronizar());
      await expect(page).toHaveScreenshot(`${tipo}-${nome}-${info.project.name}-${ms}ms.png`, { clip });
    }
  });
}
