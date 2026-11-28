/* Camada 3: atributos no HTML, para quem quer marcar sem JavaScript.
   data-cluvino-evento="compra" dispara no clique; data-cluvino-ao-aparecer="erro" dispara quando o elemento aparece. */
import { observar, visivel, type Emitir, type Seguro } from "./index";

export function camadaAtributos(_d: unknown, emitir: Emitir, seguro: Seguro) {
  document.addEventListener("click", seguro((e: MouseEvent) => {
    const el = e.target instanceof Element ? e.target.closest("[data-cluvino-evento]") : null;
    const nome = el?.getAttribute("data-cluvino-evento");
    if (nome) emitir(nome);
  }), true);

  const vistos = new WeakSet<Element>();
  observar(seguro(() => {
    document.querySelectorAll("[data-cluvino-ao-aparecer]").forEach((el) => {
      if (vistos.has(el) || !visivel(el)) return;
      vistos.add(el);
      const nome = el.getAttribute("data-cluvino-ao-aparecer");
      if (nome) emitir(nome);
    });
  }));
}
