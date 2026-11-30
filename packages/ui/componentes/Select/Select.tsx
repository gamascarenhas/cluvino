/* Select próprio: botão do tamanho de um campo e lista desenhada pelo design system, logo abaixo do campo
   (ou acima, se não couber). Padrão "select-only combobox" da WAI-ARIA: o foco fica no botão e a opção ativa
   é indicada por aria-activedescendant. Teclado: setas, Home, End, Enter, Espaço, Esc, Tab e letras. */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export interface OpcaoSelect<V extends string> {
  valor: V;
  rotulo: string;
  icone?: ReactNode;
  desativada?: boolean;
}

export interface PropsSelect<V extends string> {
  valor: V;
  opcoes: OpcaoSelect<V>[];
  aoMudar: (valor: V) => void;
  /** rótulo visível ligado ao campo (id de um elemento) ou nome acessível direto */
  rotuladoPor?: string;
  rotulo?: string;
  desativado?: boolean;
  erro?: boolean;
  tamanho?: "md" | "sm";
  className?: string;
  id?: string;
}

const ALTURA_OPCAO = 40;
const ALTURA_MAX = 280;

export function Select<V extends string>({
  valor, opcoes, aoMudar, rotuladoPor, rotulo, desativado, erro, tamanho = "md", className, id,
}: PropsSelect<V>) {
  const base = useId();
  const idCampo = id ?? `${base}-campo`;
  const idLista = `${base}-lista`;
  const idOpcao = (i: number) => `${base}-op-${i}`;
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const [lado, setLado] = useState<"baixo" | "cima">("baixo");
  const raiz = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const busca = useRef({ texto: "", ate: 0 });

  const indiceAtual = Math.max(0, opcoes.findIndex((o) => o.valor === valor));
  const atual = opcoes[indiceAtual];
  const habilitadas = opcoes.map((o, i) => (o.desativada ? -1 : i)).filter((i) => i >= 0);

  const abrir = (em = indiceAtual) => {
    if (desativado) return;
    const caixa = campo.current!.getBoundingClientRect();
    const altura = Math.min(opcoes.length * ALTURA_OPCAO + 8, ALTURA_MAX);
    const embaixo = window.innerHeight - caixa.bottom;
    setLado(embaixo < altura + 8 && caixa.top > embaixo ? "cima" : "baixo");
    setAtivo(em);
    setAberto(true);
  };
  const fechar = () => setAberto(false);
  const escolher = (i: number) => {
    const o = opcoes[i];
    if (!o || o.desativada) return;
    if (o.valor !== valor) aoMudar(o.valor);
    fechar();
  };
  const mover = (passo: number) => {
    const pos = habilitadas.indexOf(ativo);
    setAtivo(habilitadas[Math.min(habilitadas.length - 1, Math.max(0, (pos < 0 ? 0 : pos) + passo))]);
  };
  const porLetra = (letra: string) => {
    const agora = Date.now();
    busca.current = { texto: (agora < busca.current.ate ? busca.current.texto : "") + letra.toLowerCase(), ate: agora + 600 };
    const { texto } = busca.current;
    const inicio = aberto ? ativo : indiceAtual;
    const ordem = [...habilitadas.filter((i) => i > inicio), ...habilitadas.filter((i) => i <= inicio)];
    const achou = ordem.find((i) => opcoes[i].rotulo.toLowerCase().startsWith(texto))
      ?? ordem.find((i) => opcoes[i].rotulo.toLowerCase().startsWith(texto[0]));
    if (achou === undefined) return;
    if (aberto) setAtivo(achou); else if (opcoes[achou].valor !== valor) aoMudar(opcoes[achou].valor);
  };

  const tecla = (e: React.KeyboardEvent) => {
    if (desativado) return;
    if (!aberto) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); abrir(); }
      else if (e.key === "Home") { e.preventDefault(); abrir(habilitadas[0]); }
      else if (e.key === "End") { e.preventDefault(); abrir(habilitadas[habilitadas.length - 1]); }
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) porLetra(e.key);
      return;
    }
    switch (e.key) {
      case "ArrowDown": e.preventDefault(); if (e.altKey) escolher(ativo); else mover(1); break;
      case "ArrowUp": e.preventDefault(); if (e.altKey) escolher(ativo); else mover(-1); break;
      case "Home": e.preventDefault(); setAtivo(habilitadas[0]); break;
      case "End": e.preventDefault(); setAtivo(habilitadas[habilitadas.length - 1]); break;
      case "PageDown": e.preventDefault(); mover(10); break;
      case "PageUp": e.preventDefault(); mover(-10); break;
      case "Enter": case " ": e.preventDefault(); escolher(ativo); break;
      case "Escape": e.preventDefault(); fechar(); break;
      case "Tab": escolher(ativo); break;
      default: if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) porLetra(e.key);
    }
  };

  // clique fora fecha
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) fechar(); };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [aberto]);
  // a opção ativa fica sempre visível na rolagem da lista
  useEffect(() => {
    if (aberto) lista.current?.querySelector<HTMLElement>(`#${CSS.escape(idOpcao(ativo))}`)?.scrollIntoView({ block: "nearest" });
  }, [aberto, ativo]);

  const classes = ["cv-select", `cv-select-${tamanho}`, erro && "cv-select-erro", className].filter(Boolean).join(" ");
  return (
    <div className={classes} ref={raiz}>
      <button
        ref={campo} id={idCampo} type="button" className="cv-select-campo" role="combobox"
        aria-haspopup="listbox" aria-expanded={aberto} aria-controls={idLista}
        aria-activedescendant={aberto ? idOpcao(ativo) : undefined}
        aria-labelledby={rotuladoPor ? `${rotuladoPor} ${idCampo}` : undefined}
        aria-label={rotuladoPor ? undefined : rotulo}
        aria-invalid={erro || undefined}
        disabled={desativado}
        onClick={() => (aberto ? fechar() : abrir())}
        onKeyDown={tecla}
        onBlur={(e) => { if (!raiz.current?.contains(e.relatedTarget as Node)) fechar(); }}
      >
        <span className="cv-select-valor">{atual?.icone}<span>{atual?.rotulo}</span></span>
        <svg className="cv-select-seta" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M4 6l4 4 4-4" /></svg>
      </button>
      <ul
        ref={lista} id={idLista} role="listbox" className="cv-select-lista" data-lado={lado} hidden={!aberto}
        aria-labelledby={rotuladoPor} aria-label={rotuladoPor ? undefined : rotulo} tabIndex={-1}
      >
        {opcoes.map((o, i) => (
          <li
            key={o.valor} id={idOpcao(i)} role="option" className="cv-select-opcao"
            aria-selected={o.valor === valor} aria-disabled={o.desativada || undefined} data-ativo={aberto && i === ativo ? "" : undefined}
            onPointerMove={() => { if (!o.desativada) setAtivo(i); }}
            // mousedown sem tirar o foco do botão
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => escolher(i)}
          >
            {o.icone}<span className="cv-select-rotulo">{o.rotulo}</span>
            <svg className="cv-select-check" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M3.5 8.5l3 3 6-7" /></svg>
          </li>
        ))}
      </ul>
    </div>
  );
}
