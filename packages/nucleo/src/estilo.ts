/* CSS do Cluvino, embutido para o componente funcionar sem configurar nada no projeto.
   O componente coloca este CSS sozinho na página na primeira vez que aparece, ou dentro
   da área isolada onde ele estiver, como um shadow DOM. O mesmo conteúdo está em cluvino.css. */
export const CSS_CLUVINO = `/* Cluvino: poses por humor, com transição exponencial: reage na hora e vai assentando devagar.
   A duração da transição vem da variável --t, que o componente define pela prop \`transicao\`. */

.cluvino { overflow: visible; display: block; }

/* Corpo: o triste não deforma. Ele se contrai afundando um pouco, curvado para a frente
   e um tiquinho menor, sempre com as mesmas proporções e ancorado embaixo. */
.cluvino .flutua,
.cluvino .corpo-pose,
.cluvino .salto,
.cluvino .balanco {
  transform-box: fill-box;
  transform-origin: 50% 100%;
}
.cluvino .corpo-pose {
  transform: translate(0px, 0px) rotate(0deg) scale(1);
  transition: transform var(--t) cubic-bezier(.16, 1, .3, 1);
}
.cluvino[data-humor="triste"] .corpo-pose { transform: translate(0px, 7px) rotate(-4deg) scale(0.94); }

/* Feliz parado: o corpo fica alto e cheio de ânimo, um pouco maior e erguido, sempre com as mesmas proporções */
.cluvino[data-humor="feliz"] .corpo-pose { transform: translate(0px, -5px) rotate(0deg) scale(1.05); }

/* Olhos: no triste eles afundam e olham para baixo */
.cluvino .olhos-pose { transition: transform var(--t) cubic-bezier(.16, 1, .3, 1); }
.cluvino[data-humor="triste"] .olhos-pose { transform: translate(0px, 10px); }

/* Olho: no feliz e no pulando cresce para o arco ficar legível, e no feliz parado cresce mais */
.cluvino .olho { transition: transform var(--t) cubic-bezier(.16, 1, .3, 1); }
.cluvino[data-humor="feliz"] .olho { transform: scale(1.25); }
.cluvino[data-humor="pulando"] .olho { transform: scale(1.15); }

/* Pálpebra de cima: aberta, caída e inclinada, ou meio fechada */
.cluvino .lid-esq,
.cluvino .lid-dir {
  transform: translate(0px, -34px) rotate(0deg);
  transition: transform var(--t) cubic-bezier(.16, 1, .3, 1);
}
.cluvino[data-humor="triste"] .lid-esq { transform: translate(0px, -8px) rotate(-18deg); }
.cluvino[data-humor="triste"] .lid-dir { transform: translate(0px, -8px) rotate(18deg); }
.cluvino[data-humor="pensativo"] .lid-esq { transform: translate(0px, -4px) rotate(0deg); }
.cluvino[data-humor="pensativo"] .lid-dir { transform: translate(0px, -18px) rotate(0deg); }

/* Cúmplice: feliz e esperto. Olhos em arco de sorriso, abertos por cima, e a cabeça levemente erguida */
.cluvino[data-humor="cumplice"] .corpo-pose { transform: translate(0px, -3px) rotate(0deg) scale(1.04); }
.cluvino[data-humor="cumplice"] .olho { transform: scale(1.18); }
.cluvino[data-humor="cumplice"] .lid-esq,
.cluvino[data-humor="cumplice"] .lid-dir { transform: translate(0px, -30px) rotate(0deg); }
.cluvino[data-humor="cumplice"] .lid-baixo { transform: translate(0px, 27px); }

/* Confuso: cabeça inclinada e uma pálpebra mais alta que a outra, como uma sobrancelha erguida. Os olhos têm o mesmo tamanho. */
.cluvino[data-humor="confuso"] .corpo-pose { transform: translate(-2px, 0px) rotate(-5deg) scale(1); }
.cluvino[data-humor="confuso"] .lid-esq { transform: translate(0px, -32px) rotate(0deg); }
.cluvino[data-humor="confuso"] .lid-dir { transform: translate(0px, -15px) rotate(6deg); }

/* Atento: cabeça inclinada para você, como quem aproxima o ouvido, um pouco à frente, olhos grandes, redondos e inteiros */
.cluvino[data-humor="atento"] .corpo-pose { transform: translate(0px, -3px) rotate(6deg) scale(1.05); }
.cluvino[data-humor="atento"] .olho { transform: scale(1.2); }

/* Digitando: olha para baixo, para o teclado, e as pálpebras descem junto com o olhar */
.cluvino[data-humor="digitando"] .olhos-pose { transform: translate(0px, 9px); }
.cluvino[data-humor="digitando"] .lid-esq,
.cluvino[data-humor="digitando"] .lid-dir { transform: translate(0px, -20px) rotate(0deg); }

/* Chamando: erguido e animado, olhos grandes e redondos olhando para você */
.cluvino[data-humor="chamando"] .corpo-pose { transform: translate(0px, -4px) rotate(0deg) scale(1.05); }
.cluvino[data-humor="chamando"] .olho { transform: scale(1.22); }

/* Agradecido: olhos abertos, um pouco maiores, com um sorriso suave subindo por baixo, corpo erguido e tranquilo */
.cluvino[data-humor="agradecido"] .corpo-pose { transform: translate(0px, -2px) rotate(0deg) scale(1.03); }
.cluvino[data-humor="agradecido"] .olho { transform: scale(1.15); }
.cluvino[data-humor="agradecido"] .lid-baixo { transform: translate(0px, 34px); }

/* Surpreso: olhos bem grandes e arregalados, corpo erguido */
.cluvino[data-humor="surpreso"] .corpo-pose { transform: translate(0px, -6px) rotate(0deg) scale(1.06); }
.cluvino[data-humor="surpreso"] .olho { transform: scale(1.3); }
.cluvino[data-humor="surpreso"] .lid-esq,
.cluvino[data-humor="surpreso"] .lid-dir { transform: translate(0px, -70px) rotate(0deg); }

/* Sonolento: pálpebras pesadas e relaxadas, corpo em pé e tranquilo, sem cara de triste */
.cluvino[data-humor="sonolento"] .corpo-pose { transform: translate(0px, 1px) rotate(0deg) scale(1); }
.cluvino[data-humor="sonolento"] .lid-esq,
.cluvino[data-humor="sonolento"] .lid-dir { transform: translate(0px, -5px) rotate(0deg); }
.cluvino[data-humor="sonolento"] .lid-baixo { transform: translate(0px, 50px); }

/* Zzz do sonolento: só aparece quando ele cochila, e a animação vem do componente */
.cluvino .zzz,
.cluvino .coracao { opacity: 0; }

/* Pálpebra de baixo: escondida, ou sobe e faz o arco do olho feliz */
/* Pálpebra de baixo: um círculo junto com um corte reto que sempre pega o olho de borda a borda.
   Assim ela nunca morde só um pedacinho deixando branco dos lados: lá em cima faz o arco de sorriso,
   e mais embaixo corta o olho inteiro de um lado ao outro. */
.cluvino .lid-baixo {
  transform: translate(0px, 66px);
  transition: transform var(--t) cubic-bezier(.16, 1, .3, 1);
}
.cluvino[data-humor="feliz"] .lid-baixo,
.cluvino[data-humor="pulando"] .lid-baixo { transform: translate(0px, 11px); }
@media (prefers-reduced-motion: reduce) {
  .cluvino .zzz,
  .cluvino .coracao { display: none; }
  .cluvino * { transition: none !important; }
}

/* Flutuar: gira em torno do centro, não da base */
.cluvino .flutua { transform-origin: 50% 70%; }

/* o tranco da cabeça para arrumar o chapéu gira em volta da base, como o resto do corpo */
`;

const feitos = new WeakSet<Node>();

/** Coloca o CSS do Cluvino na página ou numa área isolada, uma vez só */
export function injetarEstilo(raiz?: Node | null) {
  if (typeof document === "undefined") return;
  const alvo = raiz && (raiz as ShadowRoot).host ? (raiz as ShadowRoot) : document;
  if (feitos.has(alvo)) return;
  feitos.add(alvo);
  if (alvo === document && document.querySelector("style[data-cluvino-estilo]")) return;
  if (adotarCss(alvo, CSS_CLUVINO)) return;
  const s = document.createElement("style");
  s.setAttribute("data-cluvino-estilo", "");
  s.textContent = CSS_CLUVINO;
  if (alvo === document) document.head.appendChild(s);
  else (alvo as ShadowRoot).appendChild(s);
}

const folhas = new Map<string, CSSStyleSheet>();

/** Põe o CSS por adoptedStyleSheets. Devolve false se o navegador não aceitar, e aí quem chamou usa um <style>.
    POR QUE: um <style> criado por script é barrado pela CSP do site do cliente sem 'unsafe-inline' em style-src;
    uma folha construída não depende disso, então o widget funciona em sites com CSP rígida. */
export function adotarCss(alvo: Document | ShadowRoot, css: string): boolean {
  try {
    let folha = folhas.get(css);
    if (!folha) {
      folha = new CSSStyleSheet();
      folha.replaceSync(css);
      folhas.set(css, folha);
    }
    alvo.adoptedStyleSheets = [...alvo.adoptedStyleSheets, folha];
    return true;
  } catch {
    return false;
  }
}
