/* cluvino-teste.js: painel do modo de teste (#cluvino-teste no endereço).
   Mostra se o dataLayer foi encontrado, as regras ativas e cada evento detectado com a camada que detectou.
   Só para quem abriu com #cluvino-teste; nada sai do navegador. Todo texto entra por textContent. */
import type { Regra } from "@cluvino/config";
import type { Teste } from "../deteccao";

const CSS = `
:host { all: initial; }
.painel { position: fixed; left: 12px; bottom: 12px; z-index: 2147483001; width: min(320px, calc(100vw - 24px)); max-height: 60vh; overflow: auto;
  font: 13px/1.4 system-ui, sans-serif; color: #1d2330; background: #fff; border-radius: 14px; box-shadow: 0 6px 24px rgba(20,30,60,.18); padding: 12px 14px; }
.topo { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-weight: 700; }
button { border: 0; background: #eef0f5; border-radius: 8px; padding: 4px 8px; font: inherit; cursor: pointer; }
h3 { font-size: 12px; text-transform: none; color: #5b6475; margin: 10px 0 4px; }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
.erro { color: #8a1c13; }
`;

const LIMITE: Record<string, string> = { pagina: "uma vez por página", visita: "uma vez por visita", sempre: "sempre" };
const CAMADA: Record<string, string> = { dataLayer: "dataLayer", regras: "regra", atributos: "atributo HTML", api: "cluvino()" };

function descrever(r: Regra): string {
  const g = r.gatilho;
  const quando =
    g.tipo === "endereco" ? `endereço ${g.modo === "igual" ? "igual a" : "contém"} "${g.valor}"`
    : g.tipo === "clique" ? `clique em ${g.texto ? `"${g.texto}"` : g.seletor}`
    : g.tipo === "aparece" ? `aparece ${g.seletor}`
    : g.tipo === "tempo" ? `${g.segundos} s na página`
    : "rolagem até o fim";
  return `${quando} → ${r.evento} (${LIMITE[r.limite]})`;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, texto?: string, classe?: string) {
  const e = document.createElement(tag);
  if (texto !== undefined) e.textContent = texto;
  if (classe) e.className = classe;
  return e;
}

function abrir(t: Teste) {
  const host = document.createElement("cluvino-teste");
  const sombra = host.attachShadow({ mode: "open" });
  try {
    const folha = new CSSStyleSheet();
    folha.replaceSync(CSS);
    sombra.adoptedStyleSheets = [folha];
  } catch {
    sombra.append(el("style", CSS));
  }
  const painel = el("div", undefined, "painel");
  painel.setAttribute("role", "region");
  painel.setAttribute("aria-label", "Modo de teste do Cluvino");
  sombra.append(painel);
  document.body.append(host);

  const desenhar = () => {
    const fechar = el("button", "Fechar");
    fechar.addEventListener("click", () => host.remove());
    const topo = el("div", undefined, "topo");
    topo.append(el("span", "Modo de teste do Cluvino"), fechar);

    const regras = el("ul");
    if (!t.regras.length) regras.append(el("li", "Nenhuma regra."));
    t.regras.forEach((r) => regras.append(el("li", descrever(r))));

    const eventos = el("ul");
    if (!t.eventos.length) eventos.append(el("li", "Nada ainda. Faça uma compra ou clique por aí."));
    [...t.eventos].reverse().slice(0, 30).forEach((e) =>
      eventos.append(el("li", `${new Date(e.em).toLocaleTimeString("pt-BR")} ${e.evento} — ${CAMADA[e.camada] ?? e.camada}`)));

    const partes: Node[] = [
      topo,
      el("h3", "dataLayer"), el("p", t.dataLayer ? "Encontrado." : "Não encontrado."),
      el("h3", "Regras ativas"), regras,
      el("h3", "Eventos detectados"), eventos,
    ];
    if (t.erros.length) {
      const erros = el("ul");
      t.erros.slice(-10).forEach((e) => erros.append(el("li", `${CAMADA[e.camada] ?? e.camada}: ${e.erro}`, "erro")));
      partes.push(el("h3", "Erros contidos"), erros);
    }
    painel.replaceChildren(...partes);
  };
  t.avisar = desenhar;
  desenhar();
}

const t = (window as unknown as { __cluvinoTeste?: Teste }).__cluvinoTeste;
if (t) {
  if (document.body) abrir(t);
  else document.addEventListener("DOMContentLoaded", () => abrir(t), { once: true });
}
