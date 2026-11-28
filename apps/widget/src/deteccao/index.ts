/* Detecção em camadas, toda no navegador, sem mandar nada para lugar nenhum (seção 9).
   Camada 1: dataLayer. Camada 2: regras do app. Camada 3: atributos data-cluvino-*. Camada 4: cluvino() (no index).
   POR QUE: cada camada roda isolada; um erro nela fica contido, não derruba as outras nem o site,
   e só aparece no modo de teste (seção 13). */
import type { Deteccao } from "@cluvino/config";
import { camadaAtributos } from "./atributos";
import { camadaDataLayer } from "./datalayer";
import { camadaRegras } from "./regras";

export type Camada = "dataLayer" | "regras" | "atributos" | "api";

/** Registro do modo de teste (#cluvino-teste), lido pelo painel do cluvino-teste.js. */
export interface Teste {
  dataLayer: boolean;
  regras: Deteccao["regras"];
  eventos: { evento: string; camada: Camada; em: number }[];
  erros: { camada: Camada; erro: string }[];
  avisar?: () => void;
}

export type Seguro = <A extends unknown[]>(f: (...a: A) => void) => (...a: A) => void;
export type Emitir = (evento: string) => void;

/** O elemento está na página e visível. Só existência e caixa: nunca lê valor nem texto digitado. */
export const visivel = (el: Element | null): boolean => !!el && (el as HTMLElement).getClientRects().length > 0;

/** Chama `f` quando a página muda, no máximo a cada 150 ms. */
export function observar(f: () => void) {
  let marcado = 0;
  const agendar = () => { if (!marcado) marcado = window.setTimeout(() => { marcado = 0; f(); }, 150); };
  new MutationObserver(agendar).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "hidden", "open"] });
  f();
}

export function iniciarDeteccao(d: Deteccao, disparar: (evento: string, camada: Camada) => void, teste: Teste | null) {
  if (teste) teste.regras = d.regras;
  const camadas: [Camada, (d: Deteccao, emitir: Emitir, seguro: Seguro, teste: Teste | null) => void][] = [
    ["dataLayer", camadaDataLayer],
    ["regras", camadaRegras],
    ["atributos", camadaAtributos],
  ];
  for (const [camada, iniciar] of camadas) {
    const seguro: Seguro = (f) => (...a) => {
      try { f(...a); } catch (e) {
        if (teste) { teste.erros.push({ camada, erro: String((e as Error)?.message ?? e).slice(0, 200) }); teste.avisar?.(); }
      }
    };
    if (camada === "dataLayer" && !d.dataLayer) continue;
    seguro(() => iniciar(d, (evento) => disparar(evento, camada), seguro, teste))();
  }
}
