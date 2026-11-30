/* Camada 2: regras sem código, montadas no app. Gatilhos: endereço, clique (seletor ou texto do botão),
   elemento que aparece, tempo na página e rolagem até o fim. Limite: uma vez por página, por visita ou sempre.
   Os seletores só servem para saber se um elemento existe ou foi clicado: nunca se lê valor de campo. */
import type { Deteccao, Regra } from "@cluvino/config";
import { observar, visivel, type Emitir, type Seguro } from "./index";

const CHAVE_VISITA = "cluvino:regras";
/* "Uma vez por visita" guarda só os IDs das regras já disparadas, na sessionStorage da aba, que some ao fechar. */
const lerVisita = (): string[] => { try { return JSON.parse(sessionStorage.getItem(CHAVE_VISITA) ?? "[]"); } catch { return []; } };

/** minúsculas, sem acento e com espaços simples */
const simples = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

export function camadaRegras(d: Deteccao, emitir: Emitir, seguro: Seguro) {
  if (!d.regras.length) return;
  const feitas = new Set<string>();
  const disparar = (r: Regra) => {
    if (r.limite !== "sempre" && feitas.has(r.id)) return;
    if (r.limite === "visita") {
      const v = lerVisita();
      if (v.includes(r.id)) return;
      try { sessionStorage.setItem(CHAVE_VISITA, JSON.stringify([...v, r.id])); } catch { /* sem armazenamento: vale por página */ }
    }
    feitas.add(r.id);
    emitir(r.evento);
  };
  const de = <T extends Regra["gatilho"]["tipo"]>(tipo: T) =>
    d.regras.filter((r): r is Regra & { gatilho: Extract<Regra["gatilho"], { tipo: T }> } => r.gatilho.tipo === tipo);

  const enderecos = de("endereco");
  if (enderecos.length) {
    let ultimo = "";
    const conferir = seguro(() => {
      const atual = location.pathname + location.search + location.hash;
      if (atual === ultimo) return;
      ultimo = atual;
      for (const r of enderecos) {
        const v = r.gatilho.valor;
        if (r.gatilho.modo === "igual" ? location.pathname === v || atual === v : atual.includes(v)) disparar(r);
      }
    });
    conferir();
    // lojas de página única trocam o endereço sem recarregar
    setInterval(conferir, 1000);
  }

  const cliques = de("clique");
  if (cliques.length) {
    document.addEventListener("click", seguro((e: MouseEvent) => {
      const alvo = e.target instanceof Element ? e.target : null;
      if (!alvo) return;
      // POR QUE: um seletor inválido (como "button[") lança erro; cada regra roda isolada para não calar as outras
      for (const r of cliques) seguro(() => {
        const { seletor, texto } = r.gatilho;
        const el = seletor ? alvo.closest(seletor) : alvo.closest('button, a, [role="button"]');
        if (!el) return;
        if (texto && !simples(el.textContent ?? "").includes(simples(texto))) return;
        disparar(r);
      })();
    }), true);
  }

  const aparece = de("aparece");
  if (aparece.length) {
    const estava = new Map<string, boolean>();
    observar(seguro(() => {
      for (const r of aparece) seguro(() => {
        const tem = visivel(document.querySelector(r.gatilho.seletor));
        if (tem && !estava.get(r.id)) disparar(r);
        estava.set(r.id, tem);
      })();
    }));
  }

  for (const r of de("tempo")) setTimeout(seguro(() => disparar(r)), r.gatilho.segundos * 1000);

  const rolagem = de("rolagem");
  if (rolagem.length) {
    addEventListener("scroll", seguro(() => {
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 40) rolagem.forEach(disparar);
    }), { passive: true });
  }
}
