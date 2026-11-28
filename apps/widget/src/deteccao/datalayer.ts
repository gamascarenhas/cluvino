/* Camada 1: lê os eventos de e-commerce que a loja já publica na window.dataLayer (GA4 e Google Tag Manager).
   Lê o que já está lá e envolve o push para ver o que entrar depois. O push original continua rodando
   primeiro, com os mesmos argumentos e o mesmo retorno: nada muda para o Google. */
import type { Deteccao } from "@cluvino/config";
import type { Emitir, Seguro, Teste } from "./index";

type Item = Record<string | number, unknown>;

/** Nome do evento e parâmetros, no formato do GTM ({ event }) ou do gtag (arguments: "event", nome, params). */
function ler(item: unknown): [string, unknown] | null {
  if (!item || typeof item !== "object") return null;
  const i = item as Item;
  if (typeof i.event === "string") return [i.event, i];
  if (i[0] === "event" && typeof i[1] === "string") return [i[1], i[2]];
  return null;
}

/** view_search_results sem resultados: algum results, search_results ou number_of_results igual a 0,
    em qualquer nível, ou ecommerce.items como lista vazia. Sem nenhum desses campos, não conta. */
function semResultados(p: unknown, nivel = 0): boolean {
  if (!p || typeof p !== "object" || nivel > 4) return false;
  const o = p as Item;
  for (const k of ["results", "search_results", "number_of_results"]) if (o[k] === 0 || o[k] === "0") return true;
  const e = o.ecommerce as Item | undefined;
  if (e && Array.isArray(e.items) && e.items.length === 0) return true;
  return Object.values(o).some((v) => semResultados(v, nivel + 1));
}

export function camadaDataLayer(d: Deteccao, emitir: Emitir, seguro: Seguro, teste: Teste | null) {
  const w = window as unknown as { dataLayer?: unknown[] };
  if (teste) teste.dataLayer = Array.isArray(w.dataLayer);
  const dl = (w.dataLayer = w.dataLayer || []);
  if (!Array.isArray(dl)) throw new Error("a dataLayer não é uma lista");

  const ver = seguro((item: unknown) => {
    const lido = ler(item);
    if (!lido || !Object.prototype.hasOwnProperty.call(d.mapa, lido[0])) return;
    const alvo = d.mapa[lido[0]];
    if (!alvo) return;
    if (lido[0] === "view_search_results" && !semResultados(lido[1])) return;
    emitir(alvo);
  });

  dl.forEach(ver);
  const original = dl.push;
  dl.push = function (this: unknown[], ...itens: unknown[]) {
    const r = original.apply(this, itens);
    itens.forEach(ver);
    return r;
  };
}
