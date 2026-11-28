/// <reference path="./css.d.ts" />
/* Núcleo: o personagem e tudo o que ele sabe fazer, sem nada de site.
   Serve tanto para o widget do cliente quanto para o configurador e qualquer app React. */
export { Cluvino, Cluvino as Mascote, HUMORES, normalizarHumor, EXPO_IN, EXPO_IO, EXPO_OUT, useHumor } from "./Cluvino";
export type { Humor, HumorAntigo, CluvinoProps, CluvinoProps as MascoteProps } from "./Cluvino";
export {
  registrarForma, registrarCor, registrarChapeu,
  pegarForma, pegarCor, pegarChapeu,
  listarFormas, listarCores, listarChapeus,
} from "./personagens";
export type { Personagem, Chapeu, Peca, PecaChapeu, Tom } from "./personagens";
export { default as cssCluvino } from "./cluvino.css";
export { adotarCss } from "./estilo";
