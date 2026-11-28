/* =====================================================================
   Registro de personagens

   Cada personagem é só dado: as peças do corpo, a cauda de balão, onde ficam
   os olhos e de onde saem os Zs. O componente desenha qualquer um deles com
   as mesmas animações, então criar um personagem novo é só registrar a forma.

   Tudo está no mesmo espaço de desenho, de 50 a 350 na largura e de 40 a 360 na altura.
   O corpo deve caber mais ou menos entre 80 e 320 nos dois eixos.
   ===================================================================== */

export type Peca =
  | { path: string }
  | { rect: [x: number, y: number, largura: number, altura: number, raio: number] }
  | { circle: [cx: number, cy: number, r: number] };

export interface Personagem {
  corpo: Peca[];
  /** cauda de balão: true usa a padrão, uma string usa um path próprio, false fica sem */
  cauda?: boolean | string;
  /** y = altura dos olhos, distancia = do centro até cada olho, tamanho = escala dos olhos */
  olhos: { y: number; distancia: number; tamanho?: number };
  /** de onde saem os Zs do sonolento */
  zzz: [number, number];
}

export const CAUDA_PADRAO =
  "M 125 280 C 124 300 120 318 112 330 C 108 337 114 342 121 339 C 145 330 165 318 178 300 Z";

const formas: Record<string, Personagem> = {
  balao: {
    corpo: [{ rect: [80, 80, 240, 240, 80] }],
    cauda: true,
    olhos: { y: 190, distancia: 52 },
    zzz: [298, 100],
  },
  nuvem: {
    corpo: [{ rect: [82, 190, 238, 130, 65] }, { circle: [140, 208, 60] }, { circle: [212, 172, 82] }, { circle: [268, 215, 55] }],
    cauda: true,
    olhos: { y: 225, distancia: 50 },
    zzz: [274, 106],
  },
  hexagono: {
    corpo: [{ path: "M 315 174.02 Q 330 200 315 225.98 L 280 286.6 Q 265 312.58 235 312.58 L 165 312.58 Q 135 312.58 120 286.6 L 85 225.98 Q 70 200 85 174.02 L 120 113.4 Q 135 87.42 165 87.42 L 235 87.42 Q 265 87.42 280 113.4 Z" }],
    cauda: true,
    olhos: { y: 196, distancia: 52 },
    zzz: [284, 102],
  },
  bolha: {
    corpo: [{ circle: [200, 200, 122] }],
    cauda: true,
    olhos: { y: 195, distancia: 50 },
    zzz: [296, 98],
  },
  pilula: {
    corpo: [{ rect: [68, 125, 264, 190, 95] }],
    cauda: true,
    olhos: { y: 214, distancia: 56 },
    zzz: [318, 124],
  },
  triangulo: {
    corpo: [{ path: "M 242.1 149.0 L 306.7 264.2 C 329.2 304.4 320.1 320.0 274.0 320.0 L 126.0 320.0 C 79.9 320.0 70.8 304.4 93.3 264.2 L 157.9 149.0 C 188.2 95.0 211.8 95.0 242.1 149.0 Z" }],
    cauda: true,
    olhos: { y: 244, distancia: 47, tamanho: 0.95 },
    zzz: [276, 142],
  },
};

const cores: Record<string, string> = {
  coral: "#FF6B47",
  azul: "#1E90E6",
  verde: "#1FBF8F",
  roxo: "#8B5CF6",
  amarelo: "#FFB020",
  rosa: "#FF4F9A",
  grafite: "#2F3542",
};

/** Cria ou troca uma forma. Ex.: registrarForma("estrela", { corpo: [{ path: "M ..." }], cauda: true, olhos: { y: 200, distancia: 50 }, zzz: [290, 100] }) */
export function registrarForma(nome: string, def: Personagem) {
  formas[nome] = def;
}
/** Cria ou troca um nome de cor. Também dá para passar qualquer cor CSS direto. */
export function registrarCor(nome: string, valor: string) {
  cores[nome] = valor;
}
export const pegarForma = (nome: string): Personagem => formas[nome] ?? formas.balao;
export const pegarCor = (nome: string): string => cores[nome] ?? nome;
export const listarFormas = () => Object.keys(formas);
export const listarCores = () => ({ ...cores });

/* =====================================================================
   Chapéus

   Também são só dado. Cada peça diz qual tom usa: "cor" é a cor escolhida para o chapéu,
   "escura" e "clara" são calculadas a partir dela, e "detalhe" é a segunda cor, como a borla do capelo.
   O desenho fica com a base em y = 0 e sobe para y negativo. O componente faz o chapéu flutuar
   um pouco acima da cabeça de qualquer forma, sem encostar, e acompanha o morph.
   ===================================================================== */
export type Tom = "cor" | "escura" | "clara" | "detalhe";
export type PecaChapeu = Peca & { tom?: Tom };
export interface Chapeu {
  pecas: PecaChapeu[];
  /** cor padrão do chapéu e do detalhe */
  cor: string;
  detalhe: string;
  /** inclinação em graus, como o boné meio de lado */
  inclina?: number;
}

/* Chapéus minimalistas: poucas formas chapadas, bem cheias, para ter presença ao lado do corpo */
const chapeus: Record<string, Chapeu> = {
  coroa: {
    cor: "#FFC83D",
    detalhe: "#FFC83D",
    pecas: [
      { path: "M -70 0 L -74 -52 Q -77 -76 -60 -63 L -43 -50 Q -36 -44 -31 -52 L -11 -80 Q 0 -98 11 -80 L 31 -52 Q 36 -44 43 -50 L 60 -63 Q 77 -76 74 -52 L 70 0 Q 70 10 60 10 L -60 10 Q -70 10 -70 0 Z", tom: "cor" },
    ],
  },
  capelo: {
    cor: "#2F3542",
    detalhe: "#FFC83D",
    pecas: [
      { path: "M -50 2 L -50 -24 Q -50 -32 -42 -32 L 42 -32 Q 50 -32 50 -24 L 50 2 Q 50 10 42 12 Q 0 22 -42 12 Q -50 10 -50 2 Z", tom: "escura" },
      { path: "M -86 -39 Q -104 -45 -86 -51 L -14 -73 Q 0 -78 14 -73 L 86 -51 Q 104 -45 86 -39 L 14 -17 Q 0 -12 -14 -17 Z", tom: "cor" },
      { path: "M -1 -52 L 63 -43 Q 72 -42 72 -33 L 72 8 Q 72 18 62 18 Q 52 18 52 8 L 52 -26 Q 52 -31 47 -32 L 0 -39 Q -6 -40 -6 -46 Q -6 -53 -1 -52 Z", tom: "detalhe" },
    ],
  },
  bone: {
    cor: "#1E90E6",
    detalhe: "#1E90E6",
    inclina: -4,
    pecas: [
      /* a aba nasce de dentro da cúpula, com a parte de baixo alinhada, e o boné todo fica centrado */
      { path: "M -14 -4 C 30 -15 92 -15 112 -2 Q 123 6 110 14 C 86 19 32 17 -14 10 Z", tom: "escura" },
      { path: "M -94 10 Q -104 10 -104 0 C -104 -48 -70 -70 -34 -70 C 2 -70 36 -48 36 0 Q 36 10 26 10 Z", tom: "cor" },
    ],
  },
  cartola: {
    cor: "#2F3542",
    detalhe: "#FF6B47",
    pecas: [
      { path: "M -50 -2 L -56 -110 Q -56 -120 -46 -120 L 46 -120 Q 56 -120 56 -110 L 50 -2 Z", tom: "cor" },
      { path: "M -48 -34 L 48 -34 Q 52.5 -34 52.2 -29.5 L 51.3 -18.5 Q 51 -14 46.5 -14 L -46.5 -14 Q -51 -14 -51.3 -18.5 L -52.2 -29.5 Q -52.5 -34 -48 -34 Z", tom: "detalhe" },
      { path: "M -92 2 Q -92 -12 -76 -12 L 76 -12 Q 92 -12 92 2 Q 92 14 76 14 L -76 14 Q -92 14 -92 2 Z", tom: "cor" },
    ],
  },
  gorro: {
    cor: "#8B5CF6",
    detalhe: "#FFC83D",
    pecas: [
      { path: "M -68 0 C -68 -50 -36 -76 0 -76 C 36 -76 68 -50 68 0 Z", tom: "cor" },
      { rect: [-74, -14, 148, 30, 15], tom: "escura" },
      { circle: [0, -84, 20], tom: "detalhe" },
    ],
  },
  festa: {
    cor: "#1FBF8F",
    detalhe: "#FFC83D",
    inclina: 8,
    pecas: [
      { path: "M -51 4 L -10 -100 Q 0 -124 10 -100 L 51 4 Q 55 14 44 14 L -44 14 Q -55 14 -51 4 Z", tom: "cor" },
      { circle: [0, -118, 16], tom: "detalhe" },
    ],
  },
};

/** Cria ou troca um chapéu. Ex.: registrarChapeu("tiara", { cor: "#FF4F9A", detalhe: "#fff", pecas: [{ path: "M ...", tom: "cor" }] }) */
export function registrarChapeu(nome: string, def: Chapeu) {
  chapeus[nome] = def;
}
export const pegarChapeu = (nome?: string | null): Chapeu | null => (nome ? chapeus[nome] ?? null : null);
export const listarChapeus = () => Object.keys(chapeus);
