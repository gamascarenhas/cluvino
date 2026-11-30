/* O personagem estático do logo: as peças da forma, a cauda e os olhos em cápsula, já como atributos de SVG.
   A geometria vem do núcleo (a mesma do mascote animado); aqui ele fica parado e sem expressão. */
import { pegarForma } from "@cluvino/nucleo/dados";
import type { CorContexto } from "../tokens/tokens";

export const CAUDA = "M 125 280 C 124 300 120 318 112 330 C 108 337 114 342 121 339 C 145 330 165 318 178 300 Z";
export const VIEWBOX = "50 40 300 320";

export type NomeForma = "balao" | "bolha" | "nuvem" | "hexagono" | "pilula" | "triangulo";
export type Elemento =
  | { tag: "rect"; x: number; y: number; width: number; height: number; rx: number }
  | { tag: "circle"; cx: number; cy: number; r: number }
  | { tag: "path"; d: string };

export function desenho(forma: NomeForma): { corpo: Elemento[]; olhos: Elemento[] } {
  const p = pegarForma(forma);
  const corpo: Elemento[] = p.corpo.map((peca) =>
    "rect" in peca ? { tag: "rect", x: peca.rect[0], y: peca.rect[1], width: peca.rect[2], height: peca.rect[3], rx: peca.rect[4] }
    : "circle" in peca ? { tag: "circle", cx: peca.circle[0], cy: peca.circle[1], r: peca.circle[2] }
    : { tag: "path", d: peca.path });
  if (p.cauda) corpo.push({ tag: "path", d: typeof p.cauda === "string" ? p.cauda : CAUDA });
  const { y, distancia } = p.olhos;
  const olho = (cx: number): Elemento => ({ tag: "rect", x: cx - 19, y: y - 32, width: 38, height: 64, rx: 19 });
  return { corpo, olhos: [olho(200 - distancia), olho(200 + distancia)] };
}

/** Cada aplicação tem o seu personagem, a sua cor e a palavra ao lado de "cluvino". */
export const APLICACOES = {
  site: { forma: "balao", cor: "coral", produto: "" },
  app: { forma: "bolha", cor: "azul", produto: "app" },
  docs: { forma: "nuvem", cor: "verde", produto: "docs" },
  api: { forma: "hexagono", cor: "roxo", produto: "api" },
  cdn: { forma: "pilula", cor: "amarelo", produto: "cdn" },
} as const satisfies Record<string, { forma: NomeForma; cor: CorContexto; produto: string }>;
export type Aplicacao = keyof typeof APLICACOES;
