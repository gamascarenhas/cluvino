import { createElement } from "react";
import type { CorContexto } from "../tokens/tokens";
import { desenho, VIEWBOX, type NomeForma } from "./desenho";

export interface PropsPersonagem {
  forma?: NomeForma;
  /** sem cor, usa a cor de contexto do elemento pai */
  cor?: CorContexto;
  tamanho?: number;
  /** texto para leitor de tela; sem ele, o desenho é decorativo */
  rotulo?: string;
  className?: string;
}

/** Personagem parado, sem expressão: corpo em var(--ctx) e olhos brancos. */
export function Personagem({ forma = "balao", cor, tamanho = 32, rotulo, className }: PropsPersonagem) {
  const { corpo, olhos } = desenho(forma);
  const classes = ["cv-personagem", cor && `cv-cor-${cor}`, className].filter(Boolean).join(" ");
  const a11y = rotulo ? { role: "img", "aria-label": rotulo } : { "aria-hidden": true };
  return (
    <svg className={classes} viewBox={VIEWBOX} width={tamanho * 300 / 320} height={tamanho} {...a11y} focusable="false">
      <g className="cv-personagem-corpo">{corpo.map(({ tag, ...attrs }, i) => createElement(tag, { key: i, ...attrs }))}</g>
      <g className="cv-personagem-olhos">{olhos.map(({ tag, ...attrs }, i) => createElement(tag, { key: i, ...attrs }))}</g>
    </svg>
  );
}
