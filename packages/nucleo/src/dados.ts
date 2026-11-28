/* Só os dados do núcleo (humores, formas, cores e chapéus), sem React nem CSS.
   É o que o config importa, para a API validar com o mesmo normalizar() sem carregar o personagem. */
export { HUMORES, normalizarHumor } from "./humores";
export type { Humor, HumorAntigo } from "./humores";
export {
  registrarForma, registrarCor, registrarChapeu,
  pegarForma, pegarCor, pegarChapeu,
  listarFormas, listarCores, listarChapeus,
} from "./personagens";
export type { Personagem, Chapeu, Peca, PecaChapeu, Tom } from "./personagens";
