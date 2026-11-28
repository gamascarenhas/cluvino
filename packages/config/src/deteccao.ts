/* Regras de detecção: o que faz o Cluvino perceber compras, carrinho, erros e buscas no site do cliente.
   Fazem parte da ConfigSite e passam pelo normalizar(). Nada aqui executa código: só nomes de evento conhecidos,
   textos curtos e seletores CSS simples. Não existe expressão regular livre digitada pelo cliente. */

export type Limite = "pagina" | "visita" | "sempre";

export type Gatilho =
  | { tipo: "endereco"; modo: "contem" | "igual"; valor: string }
  | { tipo: "clique"; seletor: string | null; texto: string | null }
  | { tipo: "aparece"; seletor: string }
  | { tipo: "tempo"; segundos: number }
  | { tipo: "rolagem" };

export interface Regra { id: string; gatilho: Gatilho; evento: string; limite: Limite }

export interface Deteccao {
  /** camada 1: lê a window.dataLayer (GA4 e Google Tag Manager) */
  dataLayer: boolean;
  /** evento do dataLayer para evento do Cluvino; null desliga aquele evento */
  mapa: Record<string, string | null>;
  /** camada 2: regras montadas no app */
  regras: Regra[];
}

/* view_search_results só conta quando vier sem resultados (regra própria no widget). */
export const MAPA_PADRAO: Record<string, string> = {
  purchase: "compra",
  add_to_cart: "carrinho",
  begin_checkout: "novidade",
  view_search_results: "semResultado",
  sign_up: "carrinho",
  generate_lead: "carrinho",
  exception: "erro",
};

export const DETECCAO_PADRAO: Deteccao = { dataLayer: true, mapa: { ...MAPA_PADRAO }, regras: [] };

export const MAX_REGRAS = 40;
const MAX_MAPA = 30;
/** Gatilhos que só valem para chamar o visitante, não para comemorar */
export const SO_CHAMAR = ["tempo", "rolagem"] as const;

const objeto = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Texto curto: string, sem caracteres de controle, até `max` caracteres; senão null. */
export function textoCurto(v: unknown, max: number): string | null {
  if (typeof v !== "string" || v.length > max * 4) return null;
  const t = v.replace(/[\u0000-\u001f\u007f<>]/g, "").trim();
  return t && t.length <= max ? t : null;
}

/** Seletor CSS simples: tag, .classe, #id, [atributo], [atributo="valor"], combinadores e vírgula.
    POR QUE: o seletor só serve para achar elementos; recusa chaves, ponto e vírgula, barra invertida, "@",
    url( e javascript:, então nada vira CSS injetado nem código. A expressão é uma classe de caracteres só,
    sem repetição aninhada: não trava com entrada longa (ReDoS). */
export function seletorValido(v: unknown): string | null {
  const s = textoCurto(v, 200);
  if (!s || !/^[\w\s.#\-[\]="'*:>+~,()^$|]+$/.test(s)) return null;
  if (/url\(|javascript:|expression\(/i.test(s)) return null;
  return s;
}

const NOME_DATALAYER = /^[a-z][a-z0-9_]{0,40}$/;
// POR QUE: contra poluição de protótipo, estes nomes nunca viram chave (S4)
const PROIBIDAS = new Set(["__proto__", "constructor", "prototype"]);
const ID_REGRA = /^[\w-]{1,20}$/;

function gatilhoValido(v: unknown): Gatilho | null {
  const g = objeto(v);
  switch (g.tipo) {
    case "endereco": {
      const valor = textoCurto(g.valor, 200);
      return valor ? { tipo: "endereco", modo: g.modo === "igual" ? "igual" : "contem", valor } : null;
    }
    case "clique": {
      const seletor = g.seletor == null || g.seletor === "" ? null : seletorValido(g.seletor);
      const texto = g.texto == null || g.texto === "" ? null : textoCurto(g.texto, 60);
      if ((g.seletor && !seletor) || (g.texto && !texto) || (!seletor && !texto)) return null;
      return { tipo: "clique", seletor, texto };
    }
    case "aparece": {
      const seletor = seletorValido(g.seletor);
      return seletor ? { tipo: "aparece", seletor } : null;
    }
    case "tempo": {
      const s = typeof g.segundos === "number" && Number.isFinite(g.segundos) ? Math.round(g.segundos) : NaN;
      return s >= 1 && s <= 600 ? { tipo: "tempo", segundos: s } : null;
    }
    case "rolagem":
      return { tipo: "rolagem" };
    default:
      return null; // gatilho desconhecido
  }
}

/** Valida a detecção. `eventos` são os nomes de evento que o site conhece. */
export function normalizarDeteccao(v: unknown, eventos: readonly string[]): Deteccao {
  if (v === undefined || v === null) return { ...DETECCAO_PADRAO, mapa: { ...MAPA_PADRAO } };
  const d = objeto(v);
  const mapa: Record<string, string | null> = { ...MAPA_PADRAO };
  Object.entries(objeto(d.mapa)).slice(0, MAX_MAPA).forEach(([nome, alvo]) => {
    if (!NOME_DATALAYER.test(nome) || PROIBIDAS.has(nome)) return;
    if (alvo === null) mapa[nome] = null;
    else if (typeof alvo === "string" && eventos.includes(alvo)) mapa[nome] = alvo;
  });
  const regras: Regra[] = [];
  const ids = new Set<string>();
  for (const r of (Array.isArray(d.regras) ? d.regras : []).slice(0, MAX_REGRAS * 2)) {
    if (regras.length >= MAX_REGRAS) break;
    const o = objeto(r);
    const gatilho = gatilhoValido(o.gatilho);
    const evento = typeof o.evento === "string" && eventos.includes(o.evento) ? o.evento : null;
    if (!gatilho || !evento) continue;
    if ((SO_CHAMAR as readonly string[]).includes(gatilho.tipo) && evento !== "chamar") continue;
    let id = typeof o.id === "string" && ID_REGRA.test(o.id) ? o.id : `r${regras.length + 1}`;
    while (ids.has(id)) id = `${id}x`.slice(-20);
    ids.add(id);
    const limite = o.limite === "visita" || o.limite === "sempre" ? o.limite : "pagina";
    regras.push({ id, gatilho, evento, limite });
  }
  return { dataLayer: typeof d.dataLayer === "boolean" ? d.dataLayer : true, mapa, regras };
}
