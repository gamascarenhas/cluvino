import { useEffect, useRef, useState } from "react";
import { copiarTexto } from "./copiar";
import { realcar } from "./realce";

export interface PropsBlocoCodigo {
  codigo: string;
  /** o que vai para a área de transferência, se for diferente do que aparece */
  copiar?: string;
  className?: string;
}

/** Bloco de código com realce nas cores dos personagens e botão de copiar no canto. */
export function BlocoCodigo({ codigo, copiar, className }: PropsBlocoCodigo) {
  const [copiado, setCopiado] = useState(false);
  const relogio = useRef<number>();
  useEffect(() => () => window.clearTimeout(relogio.current), []);
  const clicar = async () => {
    if (!(await copiarTexto(copiar ?? codigo))) return;
    setCopiado(true);
    window.clearTimeout(relogio.current);
    relogio.current = window.setTimeout(() => setCopiado(false), 1600);
  };
  return (
    <div className={["cv-codigo", className].filter(Boolean).join(" ")}>
      <pre><code>{realcar(codigo).map((t, i) => (t.tipo === "texto" ? t.texto : <span key={i} className={`cv-cod-${t.tipo}`}>{t.texto}</span>))}</code></pre>
      <button type="button" className="cv-codigo-copiar" data-copiado={copiado || undefined}
        aria-label={copiado ? "Código copiado" : "Copiar código"} onClick={() => void clicar()}>
        <svg className="cv-icone-copiar" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          <rect x="8" y="8" width="12" height="12" rx="3" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
        </svg>
        <svg className="cv-icone-copiado" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </button>
      <span className="cv-so-leitor" aria-live="polite">{copiado ? "Código copiado" : ""}</span>
    </div>
  );
}
