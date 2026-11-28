/* Roteador mínimo pelo History API: poucas linhas no lugar de uma dependência. */
import { useEffect, useState, type AnchorHTMLAttributes, type MouseEvent } from "react";

const avisar = () => window.dispatchEvent(new Event("cluvino:rota"));

export function ir(caminho: string, substituir = false) {
  if (substituir) history.replaceState(null, "", caminho);
  else history.pushState(null, "", caminho);
  avisar();
  window.scrollTo(0, 0);
}

export function useCaminho(): string {
  const [caminho, setCaminho] = useState(location.pathname);
  useEffect(() => {
    const mudou = () => setCaminho(location.pathname);
    window.addEventListener("popstate", mudou);
    window.addEventListener("cluvino:rota", mudou);
    return () => { window.removeEventListener("popstate", mudou); window.removeEventListener("cluvino:rota", mudou); };
  }, []);
  return caminho;
}

/** Link interno: navega sem recarregar; Ctrl/Cmd+clique segue normal. */
export function Link({ href, onClick, ...resto }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const clicar = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    ir(href);
  };
  return <a href={href} onClick={clicar} {...resto} />;
}
