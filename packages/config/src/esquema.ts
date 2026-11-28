/* =====================================================================
   Configuração de um site

   É a única fonte de verdade: o configurador gera este objeto, o servidor guarda
   e entrega, e o widget lê. Tudo que chega de fora passa por normalizar(), que
   aceita só valores conhecidos e completa o que faltar com o padrão. Assim uma
   configuração velha, incompleta ou estranha nunca quebra o site do cliente.
   ===================================================================== */
import { HUMORES, listarChapeus, listarCores, listarFormas, normalizarHumor, type Humor } from "@cluvino/nucleo/dados";
import { EVENTOS_PADRAO, type ReacaoEvento } from "./eventos";
import { DETECCAO_PADRAO, MAPA_PADRAO, normalizarDeteccao, type Deteccao } from "./deteccao";

export const VERSAO = 1 as const;

export type Tamanho = "pequeno" | "medio" | "grande";
/** largura em pixels no computador; no celular o widget usa 75% disso */
export const TAMANHOS: Record<Tamanho, number> = { pequeno: 68, medio: 88, grande: 112 };

export type AcaoClique = "evento" | "link" | "nada";

export interface ConfigSite {
  versao: typeof VERSAO;
  personagem: {
    forma: string;
    cor: string;
    chapeu: string | null;
    /** null usa a cor padrão do chapéu */
    corChapeu: string | null;
    corDetalheChapeu: string | null;
  };
  comportamento: {
    /** humor de quando nada está acontecendo */
    humor: Humor;
    seguirMouse: boolean;
    passear: boolean;
    passearNoCelular: boolean;
    /** segundos sem o visitante mexer até ele cochilar; 0 nunca */
    cochilarApos: number;
  };
  posicao: {
    lado: "direita" | "esquerda";
    tamanho: Tamanho;
    /** distância das bordas no computador, em pixels; no celular usa a metade */
    distancia: number;
  };
  /** só os eventos que mudam em relação aos padrões, ou eventos novos do site */
  eventos: Record<string, ReacaoEvento>;
  /** como ele percebe o que acontece no site (seção 9) */
  deteccao: Deteccao;
  clique: {
    /** evento: avisa o site para abrir o chat dele; link: abre um endereço; nada: não faz nada */
    acao: AcaoClique;
    link: string | null;
  };
}

export const PADRAO: ConfigSite = {
  versao: VERSAO,
  personagem: { forma: "balao", cor: "coral", chapeu: null, corChapeu: null, corDetalheChapeu: null },
  comportamento: { humor: "normal", seguirMouse: false, passear: true, passearNoCelular: true, cochilarApos: 60 },
  posicao: { lado: "direita", tamanho: "medio", distancia: 24 },
  eventos: {},
  clique: { acao: "evento", link: null },
  deteccao: DETECCAO_PADRAO,
};

type Parcial<T> = { [K in keyof T]?: T[K] extends Record<string, unknown> ? Parcial<T[K]> | null : T[K] | null };
export type ConfigParcial = Parcial<Omit<ConfigSite, "eventos">> & { eventos?: Record<string, Partial<ReacaoEvento> | null> };

/* ---------- validação ---------- */

const objeto = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const sim = (v: unknown, padrao: boolean) => (typeof v === "boolean" ? v : padrao);
const umDe = <T extends string>(v: unknown, opcoes: readonly T[], padrao: T): T => (opcoes.includes(v as T) ? (v as T) : padrao);
const numero = (v: unknown, min: number, max: number, padrao: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : padrao;

/** cor: um nome registrado, hexadecimal, ou rgb e hsl simples; nada que possa injetar CSS */
export function corValida(v: unknown): string | null {
  // POR QUE: o tamanho vem antes da expressão, e a expressão não tem repetições sobrepostas; entrada longa
  // não trava o servidor nem o navegador (ReDoS, S4).
  if (typeof v !== "string" || v.length > 64) return null;
  const c = v.trim();
  if (Object.prototype.hasOwnProperty.call(listarCores(), c)) return c;
  if (/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(c)) return c;
  if (/^(rgb|hsl)a?\([\d.%\s,/]+\)$/i.test(c)) return c;
  return null;
}

/** link: só https (S6); abre com rel="noopener noreferrer" */
export function linkValido(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 2000) return null;
  try {
    const u = new URL(v.trim());
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

const humorValido = (v: unknown): Humor | undefined => {
  if (typeof v !== "string") return undefined;
  const h = normalizarHumor(v as Humor);
  return HUMORES.includes(h) ? h : undefined;
};

function reacaoValida(v: unknown): ReacaoEvento | null {
  const o = objeto(v);
  const humor = humorValido(o.humor);
  if (!humor) return null;
  const r: ReacaoEvento = { humor };
  const duracao = numero(o.duracao, 0, 60000, 0);
  if (duracao) r.duracao = duracao;
  const depois = humorValido(o.depois);
  if (depois) {
    r.depois = depois;
    const depoisPor = numero(o.depoisPor, 0, 60000, 0);
    if (depoisPor) r.depoisPor = depoisPor;
  }
  return r;
}

/** Aceita qualquer coisa e devolve uma configuração completa e segura */
export function normalizar(entrada: unknown): ConfigSite {
  const e = objeto(entrada);
  const p = objeto(e.personagem), c = objeto(e.comportamento), pos = objeto(e.posicao), cl = objeto(e.clique);
  const formas = listarFormas(), chapeus = listarChapeus();
  const chapeu = typeof p.chapeu === "string" && chapeus.includes(p.chapeu) ? p.chapeu : null;
  const eventos: Record<string, ReacaoEvento> = {};
  // POR QUE: só chaves com nome simples, no máximo 40, e nunca __proto__, constructor ou prototype
  // (contra poluição de protótipo, S4). O resto da configuração só lê campos conhecidos.
  Object.entries(objeto(e.eventos)).slice(0, 80).forEach(([nome, v]) => {
    if (Object.keys(eventos).length >= 40 || !/^[a-zA-Z][\w-]{0,40}$/.test(nome) || PROIBIDAS.has(nome)) return;
    const r = reacaoValida(v);
    if (r) eventos[nome] = r;
  });
  const link = linkValido(cl.link);
  const acao = umDe<AcaoClique>(cl.acao, ["evento", "link", "nada"], PADRAO.clique.acao);
  return {
    versao: VERSAO,
    personagem: {
      forma: typeof p.forma === "string" && formas.includes(p.forma) ? p.forma : PADRAO.personagem.forma,
      cor: corValida(p.cor) ?? PADRAO.personagem.cor,
      chapeu,
      corChapeu: chapeu ? corValida(p.corChapeu) : null,
      corDetalheChapeu: chapeu ? corValida(p.corDetalheChapeu) : null,
    },
    comportamento: {
      humor: humorValido(c.humor) ?? PADRAO.comportamento.humor,
      seguirMouse: sim(c.seguirMouse, PADRAO.comportamento.seguirMouse),
      passear: sim(c.passear, PADRAO.comportamento.passear),
      passearNoCelular: sim(c.passearNoCelular, PADRAO.comportamento.passearNoCelular),
      cochilarApos: numero(c.cochilarApos, 0, 3600, PADRAO.comportamento.cochilarApos),
    },
    posicao: {
      lado: umDe(pos.lado, ["direita", "esquerda"] as const, PADRAO.posicao.lado),
      tamanho: umDe<Tamanho>(pos.tamanho, ["pequeno", "medio", "grande"], PADRAO.posicao.tamanho),
      distancia: numero(pos.distancia, 0, 120, PADRAO.posicao.distancia),
    },
    eventos,
    deteccao: normalizarDeteccao(e.deteccao, Object.keys({ ...EVENTOS_PADRAO, ...eventos })),
    clique: { acao: acao === "link" && !link ? "evento" : acao, link: acao === "link" ? link : null },
  };
}

const PROIBIDAS = new Set(["__proto__", "constructor", "prototype"]);

/** Junta uma mudança parcial numa configuração; null apaga o valor, e um evento null volta ao padrão */
export function mesclar(base: ConfigSite, mudanca: ConfigParcial | Record<string, unknown>): ConfigSite {
  const m = objeto(mudanca);
  const junta = (a: object, b: unknown) => ({ ...a, ...objeto(b) });
  const eventos: Record<string, unknown> = { ...base.eventos };
  Object.entries(objeto(m.eventos)).forEach(([k, v]) => {
    if (v === null) delete eventos[k];
    else eventos[k] = { ...(eventos[k] as object), ...objeto(v) };
  });
  return normalizar({
    personagem: junta(base.personagem, m.personagem),
    comportamento: junta(base.comportamento, m.comportamento),
    posicao: junta(base.posicao, m.posicao),
    clique: junta(base.clique, m.clique),
    eventos,
    deteccao: m.deteccao === undefined ? base.deteccao : m.deteccao,
  });
}

/** Tira o que é igual ao padrão, para o código colado no site ficar curto */
export function compactar(c: ConfigSite): ConfigParcial {
  const fora: Record<string, unknown> = {};
  (["personagem", "comportamento", "posicao", "clique"] as const).forEach((grupo) => {
    const dif: Record<string, unknown> = {};
    Object.entries(c[grupo]).forEach(([k, v]) => {
      if ((PADRAO[grupo] as Record<string, unknown>)[k] !== v) dif[k] = v;
    });
    if (Object.keys(dif).length) fora[grupo] = dif;
  });
  if (Object.keys(c.eventos).length) fora.eventos = c.eventos;
  if (JSON.stringify(c.deteccao) !== JSON.stringify({ ...DETECCAO_PADRAO, mapa: MAPA_PADRAO })) fora.deteccao = c.deteccao;
  return fora as ConfigParcial;
}

/** As reações que valem para o site: as padrão com as do site por cima */
export const reacoes = (c: ConfigSite): Record<string, ReacaoEvento> => ({ ...EVENTOS_PADRAO, ...c.eventos });
