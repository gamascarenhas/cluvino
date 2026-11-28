/* Assistente de detecção: visita algumas páginas públicas do domínio do site, acha candidatos com heurísticas e,
   se houver IA configurada, deixa ela escolher e explicar. Nada é aplicado sem aprovação do cliente.
   Limites (S5): 10 páginas, 2 MB por página e 15 segundos no total; respeita o robots.txt.
   O conteúdo baixado não fica guardado: só as sugestões (S10). */
import { normalizarDeteccao, type Regra } from "@cluvino/config";
import { Bloqueado, buscar, type OpcoesBusca } from "./buscar";
import { analisar, simples, type Candidato } from "./heuristicas";
import { filtrarResposta, type Ia } from "./ia";
import { lerRobots, type Robots } from "./robots";

export interface Sugestao { id: string; explicacao: string; regra: Regra; pagina: string }
export interface Resultado {
  sugestoes: Sugestao[];
  plataforma: string | null;
  dataLayer: boolean;
  paginas: number;
  ia: string | null;
  avisos: string[];
}

export interface OpcoesDeteccao extends Omit<OpcoesBusca, "sinal" | "dominio"> {
  ia: Ia | null;
  /** nomes de evento que o site conhece */
  eventos: string[];
  maxPaginas?: number;
  prazoMs?: number;
  /** só para os testes: http://host:porta no lugar de https://dominio */
  origem?: string;
}

export class SemAcesso extends Error {}

const PRIORIDADE = /carrinho|cart|checkout|obrigad|sucesso|pedido|busca|search|produto|product|sacola|pagamento/;
const MAX_CANDIDATOS = 30;

export async function detectar(dominio: string, o: OpcoesDeteccao): Promise<Resultado> {
  const sinal = AbortSignal.timeout(o.prazoMs ?? 15_000);
  const busca: OpcoesBusca = { ...o, dominio, sinal };
  const origem = o.origem ?? `https://${dominio}`;
  const avisos: string[] = [];

  let robots: Robots = () => true;
  try {
    const r = await buscar(`${origem}/robots.txt`, busca);
    if (r.status === 200 && r.corpo) robots = lerRobots(r.corpo);
  } catch (e) {
    if (e instanceof Bloqueado) throw new SemAcesso(`O detector não pode visitar ${dominio}.`);
  }

  const fila: string[] = [`${origem}/`];
  const vistos = new Set<string>();
  const candidatos: Candidato[] = [];
  let plataforma: string | null = null, dataLayer = false, paginas = 0, buscouVazio = false;

  while (fila.length && paginas < (o.maxPaginas ?? 10) && !sinal.aborted) {
    const url = fila.shift()!;
    const u = new URL(url);
    const chave = u.pathname + u.search;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    if (!robots(chave)) { avisos.push(`O robots.txt pede para não visitar ${u.pathname}.`); continue; }
    let r;
    try {
      r = await buscar(url, busca);
    } catch (e) {
      if (paginas === 0 && vistos.size === 1) {
        throw new SemAcesso(e instanceof Bloqueado ? `O detector não pode visitar ${dominio}.` : `Não consegui abrir ${origem}. Confira o domínio.`);
      }
      continue;
    }
    paginas++;
    if (r.status !== 200 || !r.corpo) continue;
    const a = analisar(r.corpo, r.url);
    candidatos.push(...a.candidatos);
    plataforma ??= a.plataforma;
    dataLayer ||= a.dataLayer;
    // visita primeiro as páginas com cara de carrinho, checkout, obrigado e busca
    const novos = a.links.filter((l) => !vistos.has(new URL(l).pathname + new URL(l).search));
    novos.sort((x, y) => Number(PRIORIDADE.test(simples(y))) - Number(PRIORIDADE.test(simples(x))));
    fila.push(...novos.slice(0, 30));
    // uma busca que não acha nada mostra como o site avisa "sem resultado"
    if (a.busca && !buscouVazio) {
      buscouVazio = true;
      const b = new URL(a.busca.acao);
      b.searchParams.set(a.busca.campo, "xqzcluvinoxqz");
      fila.unshift(b.href);
    }
  }

  // sem repetir, e só o que passa pela mesma validação da ConfigSite
  const unicos: Candidato[] = [];
  const iguais = new Set<string>();
  for (const c of candidatos) {
    const k = JSON.stringify(c.regra);
    if (iguais.has(k)) continue;
    iguais.add(k);
    const valida = normalizarDeteccao({ regras: [{ ...c.regra, id: "x" }] }, o.eventos).regras[0];
    if (!valida) continue;
    unicos.push({ ...c, id: `c${unicos.length + 1}`, regra: { gatilho: valida.gatilho, evento: valida.evento, limite: valida.limite } });
    if (unicos.length >= MAX_CANDIDATOS) break;
  }

  let escolhidos = unicos.map((c) => ({ id: c.id, explicacao: c.texto }));
  let ia: string | null = null;
  if (o.ia && unicos.length) {
    try {
      const escolhas = filtrarResposta(await o.ia.organizar(unicos, plataforma), unicos);
      if (escolhas.length) { escolhidos = escolhas; ia = o.ia.nome; }
    } catch {
      avisos.push("A IA não respondeu; as sugestões vieram só das heurísticas.");
    }
  }

  const sugestoes = escolhidos.map(({ id, explicacao }) => {
    const c = unicos.find((x) => x.id === id)!;
    return { id, explicacao, regra: { ...c.regra, id: `s${id.slice(1)}${Date.now().toString(36).slice(-4)}` } as Regra, pagina: c.pagina };
  });
  return { sugestoes, plataforma, dataLayer, paginas, ia, avisos };
}
