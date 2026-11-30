/* =====================================================================
   cluvino.js: o arquivo que vai no site do cliente

   O cliente cola uma linha:
     <script src="https://cdn.seu-dominio.com/v1/cluvino.js" data-site="ID_DO_SITE" async></script>
   e o Cluvino busca a configuração daquele site no seu servidor e aparece sozinho.

   Para mandar comandos, o site usa a função cluvino(), que funciona até antes de o
   script terminar de carregar, porque os comandos ficam numa fila:
     cluvino("evento", "compra");
     cluvino("humor", "feliz", 3000);
     cluvino("passear");
     cluvino("aoClicar", () => abrirMeuChat());
   ===================================================================== */
import { HUMORES, normalizarHumor, registrarChapeu, registrarCor, registrarForma, type Humor } from "@cluvino/nucleo";
import { PADRAO, normalizar, reacoes, type ConfigSite } from "@cluvino/config";
import { iniciarDeteccao, type Camada, type Teste } from "./deteccao";
import { montar, type Montado } from "./montar";

type Fn = ((...args: unknown[]) => void) & { q?: unknown[][]; carregado?: boolean };
const w = window as unknown as { cluvino?: Fn };
const script = document.currentScript as HTMLScriptElement | null;
const dados = script?.dataset ?? {};

let widget: Montado | null = null;
const espera: unknown[][] = [];
let conhecidos: string[] = [];

/* Modo de teste: com #cluvino-teste no endereço, o painel vem à parte, do mesmo CDN, só para quem abriu.
   Ele fica fora do cluvino.js para não pesar para os visitantes comuns. Nada sai do navegador. */
const teste: Teste | null = location.hash.includes("cluvino-teste") ? { dataLayer: false, regras: [], eventos: [], erros: [] } : null;
if (teste && script?.src) {
  (window as unknown as { __cluvinoTeste?: Teste }).__cluvinoTeste = teste;
  const painel = document.createElement("script");
  const url = new URL(script.src);
  url.pathname = url.pathname.replace(/cluvino\.js$/, "cluvino-teste.js");
  url.search = "";
  painel.src = url.href;
  painel.async = true;
  document.head.appendChild(painel);
}

/** Dispara um evento conhecido do site, vindo de qualquer camada. POR QUE: só nomes conhecidos passam (S6). */
function disparar(nome: string, camada: Camada) {
  if (!widget || !conhecidos.includes(nome)) return;
  if (teste) { teste.eventos.push({ evento: nome, camada, em: Date.now() }); teste.avisar?.(); }
  widget.evento(nome);
}

/* executa um comando; os que mexem no Cluvino esperam ele existir */
function executar(cmd: unknown, ...args: unknown[]) {
  switch (cmd) {
    case "registrarForma": registrarForma(String(args[0]), args[1] as never); return;
    case "registrarChapeu": registrarChapeu(String(args[0]), args[1] as never); return;
    case "registrarCor": registrarCor(String(args[0]), String(args[1])); return;
    case "iniciar": if (!widget) iniciar(args[0]); return;
  }
  if (!widget) { espera.push([cmd, ...args]); return; }
  switch (cmd) {
    case "evento": disparar(String(args[0]), "api"); break;
    case "humor": {
      // POR QUE: só humores conhecidos; nada que vier por aqui vira HTML, endereço ou seletor (S6)
      const h = typeof args[0] === "string" ? normalizarHumor(args[0] as Humor) : null;
      if (h && HUMORES.includes(h)) widget.humor(h, typeof args[1] === "number" ? args[1] : undefined);
      break;
    }
    case "passear": void widget.passear(); break;
    case "voltar": void widget.voltar(); break;
    case "config":
      widget.configurar(args[0] as never);
      // eventos novos vindos do config passam a valer em disparar()
      conhecidos = Object.keys(reacoes(widget.atual()));
      break;
    case "aoClicar": if (typeof args[0] === "function") widget.aoClicar(args[0] as () => void); break;
    case "remover": widget.remover(); widget = null; break;
    default: console.warn(`[cluvino] comando desconhecido: ${String(cmd)}`);
  }
}

function iniciar(config: unknown) {
  const pronto = () => {
    const cfg = normalizar(config);
    conhecidos = Object.keys(reacoes(cfg));
    widget = montar(cfg);
    espera.splice(0).forEach((c) => executar(...(c as [unknown, ...unknown[]])));
    iniciarDeteccao(cfg.deteccao, disparar, teste);
  };
  if (document.body) pronto(); else document.addEventListener("DOMContentLoaded", pronto, { once: true });
}

/* a configuração vem do seu servidor pelo ID do site, ou direto no script, ou o padrão */
async function carregarConfig(): Promise<ConfigSite> {
  if (dados.config) {
    try { return normalizar(JSON.parse(dados.config)); } catch { console.warn("[cluvino] data-config inválido, usando o padrão"); }
  }
  if (dados.site) {
    const api = (dados.api || __API__).replace(/\/$/, "");
    try {
      const r = await fetch(`${api}/v1/sites/${encodeURIComponent(dados.site)}.json`, { credentials: "omit" });
      if (r.ok) return normalizar(await r.json());
      console.warn(`[cluvino] configuração do site não encontrada (${r.status}), usando o padrão`);
    } catch {
      console.warn("[cluvino] não foi possível buscar a configuração, usando o padrão");
    }
  }
  return PADRAO;
}

/* troca a função de fila do site pela real, e roda o que já estava na fila */
const fila = w.cluvino?.q ?? [];
const cluvino: Fn = (...args) => executar(...(args as [unknown, ...unknown[]]));
cluvino.carregado = true;
w.cluvino = cluvino;

/* também dá para avisar sem a função: document.dispatchEvent(new CustomEvent("cluvino", { detail: "compra" })) */
document.addEventListener("cluvino", (e) => {
  const d = (e as CustomEvent).detail;
  const nome = typeof d === "string" ? d : d?.evento;
  if (nome) executar("evento", nome);
});

const pediuIniciar = fila.some((c) => c[0] === "iniciar");
fila.forEach((c) => executar(...(c as [unknown, ...unknown[]])));
if (!pediuIniciar && dados.manual === undefined) void carregarConfig().then((c) => { if (!widget) iniciar(c); });
