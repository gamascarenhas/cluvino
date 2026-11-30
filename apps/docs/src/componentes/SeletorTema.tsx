/* Seletor de tema da docs com o Select do design system, no lugar do <select> nativo do Starlight.
   Mesmo comportamento do Starlight: guarda em localStorage("starlight-theme") e põe data-theme no <html>. */
import { useEffect, useState } from "react";
import { Select } from "@cluvino/ui";

type Tema = "auto" | "light" | "dark";
const CHAVE = "starlight-theme";
const ler = (): Tema => {
  try { const t = localStorage.getItem(CHAVE); return t === "light" || t === "dark" ? t : "auto"; } catch { return "auto"; }
};
const aplicar = (tema: Tema) => {
  const sistema = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  document.documentElement.dataset.theme = tema === "auto" ? sistema : tema;
  try { localStorage.setItem(CHAVE, tema === "auto" ? "" : tema); } catch { /* sem armazenamento */ }
};

const icone = (d: string) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d={d} /></svg>
);
const OPCOES = [
  { valor: "auto" as const, rotulo: "Auto", icone: icone("M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9H4zM2 19h20") },
  { valor: "light" as const, rotulo: "Claro", icone: icone("M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4") },
  { valor: "dark" as const, rotulo: "Escuro", icone: icone("M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z") },
];

export function SeletorTema() {
  const [tema, setTema] = useState<Tema>("auto");
  useEffect(() => {
    setTema(ler());
    const mudou = () => { if (ler() === "auto") aplicar("auto"); };
    const mq = matchMedia("(prefers-color-scheme: light)");
    mq.addEventListener("change", mudou);
    return () => mq.removeEventListener("change", mudou);
  }, []);
  return <Select tamanho="sm" rotulo="Tema" valor={tema} opcoes={OPCOES} aoMudar={(t) => { setTema(t); aplicar(t); }} className="seletor-tema" />;
}
