/* =====================================================================
   Coloca o widget na página, isolado do site do cliente.

   Usa uma tag própria com uma área isolada, então nenhum CSS do site pega no
   Cluvino e nenhum CSS do Cluvino vaza para o site. Funciona na tela toda, fixo
   num canto, ou dentro de um elemento, como na prévia do configurador.
   ===================================================================== */
import { createRoot } from "react-dom/client";
import { adotarCss, cssCluvino } from "@cluvino/nucleo";
import { mesclar, normalizar, type ConfigParcial, type ConfigSite } from "@cluvino/config";
import { Widget, type Controle } from "./Widget";

const ESTILO = `
:host { all: initial; }
.cluvino-raiz { position: absolute; inset: 0; pointer-events: none; overflow: visible; }
.cluvino-caixa { position: absolute; left: 0; top: 0; display: flex; align-items: flex-end; pointer-events: auto; cursor: pointer;
  transform-origin: 50% 100%; -webkit-tap-highlight-color: transparent; outline: none; }
.cluvino-caixa:focus-visible { outline: 2px solid currentColor; outline-offset: 4px; border-radius: 16px; }
.cluvino-caixa:active .cluvino { transform: scale(.94); transition: transform .12s; }
`;

export interface Montado extends Controle {
  /** troca a configuração inteira */
  substituir(config: ConfigSite): void;
  /** muda qualquer parte da configuração na hora */
  configurar(mudanca: ConfigParcial): void;
  /** a configuração em uso, com as mudanças de configurar() */
  atual(): ConfigSite;
  /** chamado quando o visitante clica no Cluvino */
  aoClicar(fn: () => void): () => void;
  remover(): void;
}

export interface OpcoesMontagem {
  container?: HTMLElement;
  dispositivo?: "celular" | "computador";
  zIndex?: number;
}

export function montar(entrada: unknown, op: OpcoesMontagem = {}): Montado {
  let config = normalizar(entrada);
  const host = document.createElement("cluvino-widget");
  host.setAttribute("data-cluvino", "");
  const estilo: Record<string, string> = {
    position: op.container ? "absolute" : "fixed", inset: "0", "pointer-events": "none", "z-index": String(op.zIndex ?? 2147483000),
    display: "block", margin: "0", padding: "0", border: "0", transform: "none", filter: "none", opacity: "1",
    width: "auto", height: "auto", background: "none", overflow: "visible",
    // o CSS do site não esconde nem deforma o Cluvino: visibility é herdada para dentro do shadow DOM, e
    // rotate, scale, translate, clip-path e mask pegam no host mesmo com transform: none
    visibility: "visible", rotate: "none", scale: "none", translate: "none", "clip-path": "none", mask: "none",
    "mix-blend-mode": "normal", isolation: "isolate", contain: "none", zoom: "1", "content-visibility": "visible",
  };
  Object.entries(estilo).forEach(([k, v]) => host.style.setProperty(k, v, "important"));
  if (op.container && getComputedStyle(op.container).position === "static") op.container.style.position = "relative";

  const sombra = host.attachShadow({ mode: "open" });
  /* CSS por adoptedStyleSheets (funciona com CSP rígida); <style> só como último recurso */
  if (!adotarCss(sombra, cssCluvino + ESTILO)) {
    const css = document.createElement("style");
    css.textContent = cssCluvino + ESTILO;
    sombra.append(css);
  }
  const raiz = document.createElement("div");
  raiz.className = "cluvino-raiz";
  sombra.append(raiz);
  (op.container ?? document.body).appendChild(host);

  /* o que for pedido antes de ele aparecer fica na fila e roda assim que estiver pronto */
  let real: Controle | null = null;
  const fila: ((c: Controle) => void)[] = [];
  const chamar = <T,>(f: (c: Controle) => T | Promise<T>) =>
    real ? Promise.resolve(f(real)) : new Promise<T>((ok) => fila.push((c) => ok(f(c) as T)));

  const ouvintes = new Set<() => void>();
  const clicou = () => {
    const { acao, link } = config.clique;
    if (acao === "link" && link) window.open(link, "_blank", "noopener,noreferrer");
    if (acao === "evento") document.dispatchEvent(new CustomEvent("cluvino:clique"));
    if (acao !== "nada") ouvintes.forEach((f) => f());
  };

  const app = createRoot(raiz);
  const desenhar = () => app.render(
    <Widget
      config={config} container={op.container} dispositivo={op.dispositivo} aoClicar={clicou}
      ref={(c) => { real = c; if (c) fila.splice(0).forEach((f) => f(c)); }}
    />,
  );
  desenhar();

  return {
    evento: (n) => void chamar((c) => c.evento(n)),
    humor: (h, d) => void chamar((c) => c.humor(h, d)),
    passear: () => chamar((c) => c.passear()),
    voltar: () => chamar((c) => c.voltar()),
    // POR QUE: muda o config daqui, que o clique lê, e redesenha; o Widget recebe o mesmo valor pela prop
    configurar: (m: ConfigParcial) => { config = mesclar(config, m); desenhar(); },
    substituir: (c) => { config = normalizar(c); desenhar(); },
    atual: () => config,
    aoClicar: (f) => { ouvintes.add(f); return () => ouvintes.delete(f); },
    remover: () => { app.unmount(); host.remove(); },
  };
}
