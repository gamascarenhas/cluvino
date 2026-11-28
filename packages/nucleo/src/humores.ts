/* Os humores do Cluvino, sem nada de React: o config e a API usam isto para validar. */
export type Humor =
  | "normal" | "feliz" | "pulando" | "agradecido" | "chamando" | "atento" | "digitando"
  | "pensativo" | "confuso" | "cumplice" | "surpreso" | "triste" | "sonolento";
export const HUMORES: Humor[] = ["normal", "feliz", "pulando", "agradecido", "chamando", "atento", "digitando", "pensativo", "confuso", "cumplice", "surpreso", "triste", "sonolento"];
/** Nomes antigos, ainda aceitos: paquera virou cumplice, estranhamento virou confuso e seguindo virou a opção seguirMouse */
export type HumorAntigo = "paquera" | "estranhamento" | "seguindo";
const ANTIGOS: Record<HumorAntigo, Humor> = { paquera: "cumplice", estranhamento: "confuso", seguindo: "normal" };
export const normalizarHumor = (h: Humor | HumorAntigo): Humor => (h in ANTIGOS ? ANTIGOS[h as HumorAntigo] : (h as Humor));
