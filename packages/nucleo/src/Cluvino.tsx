"use client";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { injetarEstilo } from "./estilo";
import { CAUDA_PADRAO, pegarChapeu, pegarCor, pegarForma, type Chapeu, type Peca, type Personagem, type Tom } from "./personagens";

/* O CSS entra sozinho: na primeira vez que o Cluvino aparece, o componente coloca o estilo
   na página, ou dentro do shadow DOM onde ele estiver. Funciona também com renderização no servidor. */
const useLayoutSeguro = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export type Humor =
  | "normal" | "feliz" | "pulando" | "agradecido" | "chamando" | "atento" | "digitando"
  | "pensativo" | "confuso" | "cumplice" | "surpreso" | "triste" | "sonolento";
export const HUMORES: Humor[] = ["normal", "feliz", "pulando", "agradecido", "chamando", "atento", "digitando", "pensativo", "confuso", "cumplice", "surpreso", "triste", "sonolento"];
/** Nomes antigos, ainda aceitos: paquera virou cumplice, estranhamento virou confuso e seguindo virou a opção seguirMouse */
export type HumorAntigo = "paquera" | "estranhamento" | "seguindo";
const ANTIGOS: Record<HumorAntigo, Humor> = { paquera: "cumplice", estranhamento: "confuso", seguindo: "normal" };
export const normalizarHumor = (h: Humor | HumorAntigo): Humor => (h in ANTIGOS ? ANTIGOS[h as HumorAntigo] : (h as Humor));
/** Qualquer forma registrada em personagens.ts, como balao, nuvem, hexagono, bolha, pilula ou triangulo */
export type Forma = string;

/* =====================================================================
   Morph entre formas

   Todo personagem vira o mesmo número de pontos em volta do centro: de cada ângulo,
   pega o ponto mais longe que ainda está dentro do corpo. Como todas as formas têm
   os mesmos pontos, trocar de forma é só levar cada ponto até o lugar dele na outra,
   então um círculo vai fechando as pontas até virar triângulo, e assim por diante.
   ===================================================================== */
const PONTOS = 144;
const CENTRO: [number, number] = [200, 205];
const contornos = new WeakMap<Personagem, number[]>();

const pecaParaPath = (p: Peca): string => {
  if ("path" in p) return p.path;
  if ("circle" in p) {
    const [cx, cy, r] = p.circle;
    return `M ${cx - r} ${cy} A ${r} ${r} 0 1 1 ${cx + r} ${cy} A ${r} ${r} 0 1 1 ${cx - r} ${cy} Z`;
  }
  const [x, y, w, h, r0] = p.rect;
  const r = Math.min(r0, w / 2, h / 2);
  return `M ${x + r} ${y} H ${x + w - r} A ${r} ${r} 0 0 1 ${x + w} ${y + r} V ${y + h - r} A ${r} ${r} 0 0 1 ${x + w - r} ${y + h} H ${x + r} A ${r} ${r} 0 0 1 ${x} ${y + h - r} V ${y + r} A ${r} ${r} 0 0 1 ${x + r} ${y} Z`;
};

function contorno(f: Personagem): number[] {
  const pronto = contornos.get(f);
  if (pronto) return pronto;
  const ctx = document.createElement("canvas").getContext("2d");
  const pecas = f.corpo.map((p) => new Path2D(pecaParaPath(p)));
  const dentro = (x: number, y: number) => !!ctx && pecas.some((p) => ctx.isPointInPath(p, x, y));
  const pts: number[] = [];
  for (let i = 0; i < PONTOS; i++) {
    const a = -Math.PI / 2 + (i / PONTOS) * Math.PI * 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    let r = 200;
    while (r > 0 && !dentro(CENTRO[0] + dx * r, CENTRO[1] + dy * r)) r -= 5;
    let lo = r, hi = r + 5;
    for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (dentro(CENTRO[0] + dx * m, CENTRO[1] + dy * m)) lo = m; else hi = m; }
    pts.push(CENTRO[0] + dx * lo, CENTRO[1] + dy * lo);
  }
  contornos.set(f, pts);
  return pts;
}

/* liga os pontos com curvas suaves, sem quinas de polígono */
function caminho(pts: number[]): string {
  const n = pts.length / 2;
  const P = (i: number) => { const j = ((i % n) + n) % n; return [pts[j * 2], pts[j * 2 + 1]]; };
  let d = `M ${P(0)[0].toFixed(1)} ${P(0)[1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d + " Z";
}

/* Tons de uma cor: escurece ou clareia misturando com preto ou branco. Aceita qualquer cor CSS. */
const canvasCor = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
function tom(cor: string, k: number): string {
  if (!canvasCor) return cor;
  canvasCor.fillStyle = "#000";
  canvasCor.fillStyle = cor;
  const hex = String(canvasCor.fillStyle);
  if (!hex.startsWith("#") || hex.length !== 7) return cor;
  const n = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const alvo = k < 0 ? 0 : 255;
  const m = n.map((v) => Math.round(v + (alvo - v) * Math.abs(k)));
  return `rgb(${m[0]}, ${m[1]}, ${m[2]})`;
}

/* Todos os chapéus com o mesmo peso visual: mede cada desenho e ajusta a escala para a mesma área,
   então uma cartola alta não fica maior que um boné, e o mesmo chapéu tem o mesmo tamanho em qualquer personagem. */
const TAMANHO_CHAPEU = 132;
const fatores = new WeakMap<Chapeu, number>();
function fatorChapeu(c: Chapeu): number {
  const pronto = fatores.get(c);
  if (pronto) return pronto;
  if (typeof document === "undefined") return 1;
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("style", "position:absolute;width:0;height:0;visibility:hidden");
  c.pecas.forEach((p) => {
    const e = document.createElementNS(ns, "path");
    e.setAttribute("d", pecaParaPath(p));
    svg.appendChild(e);
  });
  document.body.appendChild(svg);
  const b = svg.getBBox();
  svg.remove();
  const f = TAMANHO_CHAPEU / Math.sqrt(Math.max(1, b.width * b.height));
  fatores.set(c, f);
  return f;
}

/* O chapéu solto, preso à cabeça como numa mola: em movimentos lentos quase não muda,
   mas em pulos e trancos ele fica para trás, passa do ponto, balança e se inclina, e depois assenta.
   Simula a mola quadro a quadro seguindo o pulo, o deslocamento e o giro do corpo na cena. */
function seguirChapeu(salto: Keyframe[] | null, corpo: Corpo[] | null, dur: number): Keyframe[] | null {
  if (!salto && !corpo) return null;
  const yDoPulo: [number, number][] = salto
    ? salto.map((k) => [k.offset as number, Number(/translate\([^,]+,\s*(-?[\d.]+)px/.exec(String(k.transform))?.[1] ?? 0)])
    : [[0, 0], [1, 0]];
  const xs: [number, number][] = corpo ? corpo.map((c) => [c[0], c[1]]) : [[0, 0], [1, 0]];
  const ysc: [number, number][] = corpo ? corpo.map((c) => [c[0], c[2]]) : [[0, 0], [1, 0]];
  const rs: [number, number][] = corpo ? corpo.map((c) => [c[0], c[3]]) : [[0, 0], [1, 0]];
  const em = (l: [number, number][], t: number) => {
    const u = Math.max(0, Math.min(1, t));
    for (let i = 1; i < l.length; i++) {
      if (u <= l[i][0]) {
        const [a, va] = l[i - 1], [b, vb] = l[i];
        return b === a ? vb : va + ((vb - va) * (u - a)) / (b - a);
      }
    }
    return l[l.length - 1][1];
  };
  const alvo = (t: number) => [em(xs, t), em(yDoPulo, t) + em(ysc, t), em(rs, t)];
  const w = 2 * Math.PI * 2.6;   // quão firme é a mola
  const z = 0.28;                // quão rápido o balanço morre: baixo = mais solto
  const dt = 1 / 60;
  const passos = Math.max(2, Math.ceil(dur / 1000 / dt));
  let [px, py, pr] = alvo(0);
  let vx = 0, vy = 0, vr = 0;
  let ax0 = px;
  const k: Keyframe[] = [];
  const cada = Math.max(1, Math.round(passos / 240));
  for (let i = 0; i <= passos; i++) {
    const t = i / passos;
    const [tx, ty, tr] = alvo(t);
    vx += (w * w * (tx - px) - 2 * z * w * vx) * dt; px += vx * dt;
    vy += (w * w * (ty - py) - 2 * z * w * vy) * dt; py += vy * dt;
    vr += (w * w * (tr - pr) - 2 * z * w * vr) * dt; pr += vr * dt;
    const velCorpo = (tx - ax0) / dt; ax0 = tx;
    if (i % cada && i !== passos) continue;
    const rx = Math.max(-24, Math.min(24, (px - tx) * 1.4));
    const ry = Math.max(-42, Math.min(10, (py - ty) * 1.3));
    const rr = Math.max(-28, Math.min(28, (pr - tr) * 1.5 - velCorpo * 0.04));
    k.push({ offset: t, transform: `translate(${rx.toFixed(2)}px, ${ry.toFixed(2)}px) rotate(${rr.toFixed(2)}deg)`, easing: "linear" });
  }
  return k;
}

const expoIO = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? Math.pow(2, 20 * u - 10) / 2 : (2 - Math.pow(2, -20 * u + 10)) / 2);

/* =====================================================================
   Animação em cenas

   Cada humor tem várias cenas curtas. O Cluvino sorteia uma, toca, espera um
   instante e sorteia outra, sem repetir a mesma duas vezes seguidas.
   Toda cena começa e termina na posição de repouso, então uma encaixa na outra sem tranco.

   O corpo só se move, gira e desloca. Ele nunca é esticado, a não ser nos pulos.
   O 3D vem do paralaxe: os olhos andam um pouco mais que o corpo e o olho do lado
   para onde ele vira ou olha se achata de leve, como se estivesse numa esfera.
   ===================================================================== */

type Ponto = [number, number, number];          // momento, x, y do olhar
type Palp = [number, number, number, number];   // momento, pálpebra de cima, giro dela em graus, pálpebra de baixo
type Corpo = [number, number, number, number];  // momento, x, y, giro em graus
/* Valores que dependem da energia: o pulo, por exemplo, fica mais baixo quando ele está cansado */
type Gen<T> = T | ((energia: number) => T);
interface Camadas {
  dur: number;                 // duração em milissegundos, com energia e velocidade normais
  corpo?: Gen<Corpo[]>;        // balanço e giro do corpo
  olhar?: Ponto[];             // para onde os olhos olham
  salto?: Gen<Keyframe[]>;     // pulos, com amassar
  lift?: Gen<Keyframe[]>;      // olhos acompanhando o pulo
  palpebras?: Palp[];          // abre, fecha e inclina as pálpebras, somado à pose do humor
  piscar?: number[];           // piscadas comuns dos dois olhos, em momentos de 0 a 1
  coracoes?: number[];         // solta um coraçãozinho em cada momento, de 0 a 1
  zzzLiga?: number;            // começa a soltar Zs, um por um, neste momento de 0 a 1
  zzzDesliga?: number;         // para os Zs e some com os que estão no ar, neste momento
  piscadinha?: { lado: "esq" | "dir" | "sorte"; em: number; segura?: number }[]; // pisca um olho só, em = momento de 0 a 1, segura = ms com o olho fechado
}
/* Uma cena pode ser escrita à mão ou gerada na hora. O primeiro ponto de qualquer cena é sempre
   a posição em que o Cluvino está agora, então ele não precisa voltar para o meio entre uma cena e outra:
   pode sair olhando para a direita e ir direto para a esquerda. */
/* `seguir` faz o olhar acompanhar o mouse por um tempo sorteado entre os dois valores, em ms */
/* `estado` é guardado por Cluvino enquanto o humor não muda, para uma cena saber como a anterior terminou */
type Estado = { dormindo?: boolean; pose?: { c: [number, number, number]; o: [number, number]; p: [number, number, number] } };
type Cena = { peso?: number } & (Camadas | { gerar: (energia: number, estado: Estado) => Camadas } | { seguir: [number, number] });

/* Gerador de olhares: sorteia alvos, olha, fica parado um tempo, sorteia o próximo.
   O corpo acompanha de leve na direção do olhar, e o `acopla` diz o quanto. */
type Alvo = [number, number, number]; // x, y, peso
interface OlharCfg {
  paleta: Alvo[];
  alvos: [number, number];     // quantos alvos por cena
  mover: number;               // tempo de cada movimento, em ms
  parar: [number, number];     // tempo parado em cada alvo, em ms
  acopla: number;              // giro do corpo por unidade de olhar
  oposto?: boolean;            // prefere ir para o lado contrário ao último
}
function olharAleatorio(cfg: OlharCfg): () => Camadas {
  let ultimo: Alvo | null = null;
  return () => {
    const R = (x: number, y: number) => x + Math.random() * (y - x);
    const n = cfg.alvos[0] + Math.floor(Math.random() * (cfg.alvos[1] - cfg.alvos[0] + 1));
    const corpoDe = (x: number, y: number): [number, number, number] => [x * cfg.acopla * 0.35, y * 0.15, x * cfg.acopla];
    /* os olhos vão na frente e a cabeça vem logo depois, mais pesada, como numa pessoa */
    const atraso = Math.min(140, cfg.mover * 0.45);
    const olhar: Ponto[] = [[0, 0, 0]];
    const corpo: Corpo[] = [[0, 0, 0, 0]];
    const piscar: number[] = [];
    let t = 0;
    let [px, py] = ultimo ? [ultimo[0], ultimo[1]] : [0, 0];
    for (let i = 0; i < n; i++) {
      const opcoes = cfg.paleta.filter((p) => p !== ultimo);
      const pesos = opcoes.map((p) => {
        const contrario = ultimo !== null && p[0] !== 0 && Math.sign(p[0]) === -Math.sign(ultimo[0]);
        return p[2] * (cfg.oposto && contrario ? 3 : 1);
      });
      let sorte = Math.random() * pesos.reduce((x, y) => x + y, 0);
      let k = 0;
      while (k < opcoes.length - 1 && (sorte -= pesos[k]) > 0) k++;
      const alvo = opcoes[k];
      ultimo = alvo;
      const [x, y] = [alvo[0] * R(0.85, 1.1), alvo[1] * R(0.85, 1.1)];
      /* em olhadas longas às vezes ele pisca no meio do caminho, como a gente faz */
      if (Math.hypot(x - px, y - py) > 18 && Math.random() < 0.35) piscar.push(t + cfg.mover * 0.2);
      const parar = R(cfg.parar[0], cfg.parar[1]);
      const inicio = t;
      corpo.push([inicio + atraso, ...corpoDe(px, py)]);
      t += cfg.mover;
      olhar.push([t, x, y]);
      /* microajustes do olhar enquanto está parado: o olho nunca fica 100% imóvel */
      olhar.push([t + parar * R(0.35, 0.6), x + R(-1.2, 1.2), y + R(-1, 1)]);
      corpo.push([Math.min(inicio + atraso + cfg.mover * 1.7, t + parar - 10), ...corpoDe(x, y)]);
      t += parar;
      olhar.push([t, x + R(-1, 1), y + R(-0.8, 0.8)]);
      corpo.push([t, ...corpoDe(x, y)]);
      [px, py] = [x, y];
    }
    return {
      dur: t,
      olhar: olhar.map(([m, x, y]): Ponto => [m / t, x, y]),
      corpo: corpo.map(([m, x, y, r]): Corpo => [m / t, x, y, r]),
      piscar: piscar.map((m) => m / t),
    };
  };
}

/* Curvas exponenciais em tudo: o movimento começa ou termina de forma bem marcada, nunca em ritmo constante.
   EXPO_IO acelera forte e freia forte, EXPO_OUT sai disparado e assenta devagar, EXPO_IN começa devagar e termina de uma vez. */
export const EXPO_IO = "cubic-bezier(.87, 0, .13, 1)";
export const EXPO_OUT = "cubic-bezier(.16, 1, .3, 1)";
export const EXPO_IN = "cubic-bezier(.7, 0, .84, 0)";
const FLUIDO = "cubic-bezier(.8, 0, .2, 1)";          // exponencial um pouco mais macio, para o que flutua sem parar
const SUAVE = EXPO_IO;
const RAPIDO = EXPO_OUT;
const SOBE = EXPO_OUT;                                // o pulo dispara e perde força no alto
const DESCE = EXPO_IN;                                // e despenca cada vez mais rápido
const POUSA = EXPO_OUT;
const SACADA = "cubic-bezier(.16, 1.22, .3, 1)";      // olhada exponencial que passa um tiquinho do ponto e volta
const SEGUE = "cubic-bezier(.16, 1.15, .3, 1)";       // os olhos chegando depois do corpo, com um leve balanço

/* escolhe a curva pelo tempo do trecho: trechos curtos ganham o passa e volta, os longos ficam macios */
const curva = (pts: number[][], i: number, dur: number, curta: string, limite: number) =>
  i < pts.length - 1 && (pts[i + 1][0] - pts[i][0]) * dur < limite ? curta : SUAVE;

const corpoFrames = (pts: Corpo[]): Keyframe[] =>
  pts.map(([offset, x, y, r]) => ({ offset, transform: `translate(${x}px, ${y}px) rotate(${r}deg)`, easing: SUAVE }));

/* Paralaxe do corpo nos olhos: o rosto está na frente de uma esfera.
   Quando o corpo gira, os olhos escorregam para o lado do giro mais do que o corpo,
   o olho que vai para a borda se achata e chega um tiquinho depois, com um leve balanço. */
const paralaxeFrames = (pts: Corpo[], lado: "esq" | "dir", dur = 1000): Keyframe[] =>
  pts.map(([offset, x, y, r], i) => {
    const virando = lado === "dir" ? Math.max(0, r) : Math.max(0, -r);
    const outro = lado === "dir" ? Math.max(0, -r) : Math.max(0, r);
    const sx = 1 - 0.028 * virando - 0.008 * outro;
    const desliza = r * (virando > 0 ? 1.35 : 1.75) + x * 0.5;
    return { offset, transform: `translate(${desliza}px, ${y * 0.35 + Math.abs(r) * 0.12}px) scale(${sx}, 1)`, easing: curva(pts, i, dur, SEGUE, 420) };
  });

/* Olhar: os olhos andam sobre a frente de uma esfera.
   O olho que vai para a borda se achata bastante e anda mais, o outro anda menos,
   então eles se aproximam como num rosto virando. Olhando de lado eles descem de leve, seguindo a curva,
   e olhando para cima ou para baixo eles se achatam na altura. Movimentos curtos passam do ponto e voltam. */
const olhoFrames = (pontos: Ponto[], lado: "esq" | "dir", dur = 1000): Keyframe[] =>
  pontos.map(([offset, x, y], i) => {
    const t = x / 16;
    const longe = lado === "esq" ? Math.max(0, -t) : Math.max(0, t);
    const perto = lado === "esq" ? Math.max(0, t) : Math.max(0, -t);
    const sx = 1 - 0.27 * longe - 0.07 * perto;
    const sy = 1 - 0.11 * Math.min(1, Math.abs(y) / 10);
    const mx = x * (longe > 0 ? 1.05 : 0.78);
    const my = y + Math.abs(t) * 2;
    return { offset, transform: `translate(${mx}px, ${my}px) scale(${sx}, ${sy})`, easing: curva(pontos, i, dur, SACADA, 260) };
  });

/* Gera uma sequência de pulinhos. xs tem um ponto a mais que hs: de onde sai e onde pousa cada pulo. */
function pulinhos(xsIn: number[], hsIn: number[], girosIn: number[], usado: number, a: number) {
  const xs = xsIn.map((v) => v * a);
  /* a altura do pulo não cai com o cansaço: ele cansa no ritmo e nas pausas, mas quando pula, pula alto */
  const hs = hsIn.map((v) => v * Math.max(0.95, Math.min(a, 1.2)));
  const giros = girosIn.map((v) => v * a);
  const n = hs.length;
  const p = usado / n;
  const salto: Keyframe[] = [];
  const lift: Keyframe[] = [];
  const corpo: Corpo[] = [];
  const k = (offset: number, x: number, y: number, sx: number, sy: number, easing: string) => {
    salto.push({ offset, transform: `translate(${x}px, ${y}px) scale(${sx}, ${sy})`, easing });
    lift.push({ offset, transform: `translate(0px, ${y * 0.3 + (sy < 1 ? 3 : 0)}px)`, easing });
  };
  for (let i = 0; i < n; i++) {
    const b = i * p;
    const h = hs[i];
    const sxL = 1 + 0.02 + h * 0.0017;
    const syL = 1 - (0.02 + h * 0.0025);
    k(b, xs[i], 0, 1, 1, SUAVE);
    k(b + 0.18 * p, xs[i], 0, sxL, syL, SOBE);
    k(b + 0.5 * p, (xs[i] + xs[i + 1]) / 2, -h, 1 - h * 0.0013, 1 + h * 0.002, DESCE);
    k(b + 0.82 * p, xs[i + 1], 0, sxL, syL, POUSA);
    corpo.push([b, 0, 0, 0], [b + 0.5 * p, 0, 0, giros[i]]);
  }
  k(usado, xs[n], 0, 1, 1, SUAVE);
  k(1, xs[n], 0, 1, 1, SUAVE);
  corpo.push([usado, 0, 0, 0], [1, 0, 0, 0]);
  return { salto, lift, corpo };
}

/* Escolhe, de uma vez, as três peças de uma sequência de pulinhos */
const hops = (xs: number[], hs: number[], giros: number[], usado = 0.9) => ({
  salto: (a: number) => pulinhos(xs, hs, giros, usado, a).salto,
  lift: (a: number) => pulinhos(xs, hs, giros, usado, a).lift,
  corpo: (a: number) => pulinhos(xs, hs, giros, usado, a).corpo,
});
const P3 = hops([0, 0, 0, 0], [32, 34, 30], [-6, 6, -3]);
const P_ALTO = hops([0, 0], [44], [0], 0.6);
const P_LATERAIS = hops([0, -14, 0, 14, 0], [30, 30, 30, 30], [-8, 8, 8, -8], 0.92);
const P_RAPIDOS = hops([0, 0, 0, 0], [28, 28, 28], [-4, 4, -3], 0.92);

/* Nos valores abaixo, energia 1 é o movimento exagerado. O dia a dia é bem mais sutil,
   porque cada humor sorteia uma energia menor na maior parte das vezes. */
const PALETA_NORMAL: Alvo[] = [[0, 0, 1], [-16, 0, 2], [16, 0, 2], [0, -10, 1.5], [0, 10, 1.2], [-12, -8, 1], [12, -8, 1], [-12, 8, 0.6], [12, 8, 0.6]];
const PALETA_FELIZ: Alvo[] = [[-16, -2, 2], [16, -2, 2], [0, -10, 1.5], [-12, -8, 1.5], [12, -8, 1.5], [0, 0, 0.7]];
const PALETA_TRISTE: Alvo[] = [[0, 5, 3], [-16, 2, 1.5], [16, 2, 1.5], [0, -14, 1], [-10, 6, 1], [10, 6, 1]];
const PALETA_PENSATIVO: Alvo[] = [[-16, -4, 2], [16, -4, 2], [-12, -8, 1.5], [12, -8, 1.5], [0, -10, 1]];

const PALETA_CUMPLICE: Alvo[] = [[0, -1, 3], [-14, -2, 1.5], [14, -2, 1.5], [0, -6, 1]];
const PALETA_CONFUSO: Alvo[] = [[-12, -8, 2], [12, -8, 2], [0, -10, 1.5], [-16, 0, 1], [16, 0, 1]];
const PALETA_ATENTO: Alvo[] = [[0, 0, 4], [-4, -1, 1], [4, -1, 1], [0, -3, 1]];
const P_DOIS = hops([0, 0, 0], [26, 30], [-4, 4], 0.7);

/* Digitando: os olhos leem uma linha da esquerda para a direita, aos pulinhos, a cada toque o corpo dá uma batidinha,
   e no fim da linha os olhos voltam rápido para o começo da próxima, como quem está escrevendo. */
function digitar(): Camadas {
  const R = (x: number, y: number) => x + Math.random() * (y - x);
  const olhar: Ponto[] = [[0, -10, 0]];
  const corpo: Corpo[] = [[0, 0, 0, 0]];
  let t = 0;
  const linhas = Math.random() < 0.5 ? 1 : 2;
  for (let l = 0; l < linhas; l++) {
    const y = l * 2;
    let x = -11 + R(-1, 2);
    const passos = 4 + Math.floor(Math.random() * 4);
    for (let i = 0; i < passos; i++) {
      t += 70;
      x = Math.min(12, x + R(3, 5.5));
      olhar.push([t, x, y]);
      corpo.push([t, 0, 2.5, R(-1.2, 1.2)]);   // toque
      t += R(110, 260);
      olhar.push([t, x, y]);
      corpo.push([t, 0, 0, 0]);
    }
    t += 150;
    const volta = -11 + R(-1, 2);
    olhar.push([t, volta, y + 2]);                // volta para o começo da linha
    corpo.push([t, 0, 0, 0]);
    t += R(150, 350);
    olhar.push([t, volta, y + 2]);
    corpo.push([t, 0, 0, 0]);
  }
  return {
    dur: t,
    olhar: olhar.map(([m, x, y]): Ponto => [m / t, x, y]),
    corpo: corpo.map(([m, x, y, r]): Corpo => [m / t, x, y, r]),
  };
}
const PALETA_SURPRESO: Alvo[] = [[-14, -3, 2], [14, -3, 2], [0, -8, 1.5], [-8, 6, 1], [8, 6, 1], [0, 0, 0.5]];
const PALETA_SONO: Alvo[] = [[0, 1, 2], [-10, 1, 1], [10, 1, 1], [0, 0, 0.6]];
const P_SUSTO = hops([0, 0], [30], [0], 0.5);

/* Sonolento: um ciclo sem fim de cochilar e acordar, sorteado inteiro a cada vez, então nunca se repete igual.
   Dormindo ele fica com uma fresta de olho, inclinada na diagonal. Ao acordar leva um susto e pula,
   olha para os lados assustado, balança a cabeça rápido e depois vai fechando os olhos devagar,
   afundando junto com o corpo, até dormir de novo. Às vezes só dá uma cabeceada e volta a dormir.
   As pálpebras são somadas à pose do sonolento no CSS, que tem a de cima em -5 e a de baixo em 50. */
const DORME: [number, number] = [4, -17];   // fresta: a de cima desce um pouco e a de baixo sobe
const ACORDA: [number, number] = [-30, 22]; // olhos arregalados
function cochilo(estado: Estado): Camadas {
  const R = (x: number, y: number) => x + Math.random() * (y - x);
  const sinal = () => (Math.random() < 0.5 ? -1 : 1);
  const corpo: Corpo[] = [];
  const olhar: Ponto[] = [];
  const palpebras: Palp[] = [];
  const pulo: [number, number, number, number][] = []; // momento, altura, largura, achatado
  const C = (t: number, x: number, y: number, r: number) => corpo.push([t, x, y, r]);
  const O = (t: number, x: number, y: number) => olhar.push([t, x, y]);
  const P = (t: number, cima: number, giro: number, baixo: number) => palpebras.push([t, cima, giro, baixo]);
  let t = 0;
  let desliga: number | undefined;

  if (!estado.dormindo || !estado.pose) {
    /* ainda acordado: fica um pouco sonolento olhando e começa a fechar */
    C(0, 0, 0, 0); O(0, 0, 1); P(0, 0, 0, 0);
    t = R(1200, 2600);
    C(t, R(-2, 2), 1, R(-2, 2)); O(t, R(-6, 6), 2); P(t, 0, 0, 0);
  } else {
    /* dormindo: fica um tempo assim, respirando, e acorda de repente */
    const { c, o, p } = estado.pose;
    C(0, ...c); O(0, ...o); P(0, ...p);
    t = R(2800, 5800);
    C(t * 0.5, c[0], c[1] + 1.5, c[2]); O(t * 0.5, ...o); P(t * 0.5, ...p);
    C(t, ...c); O(t, ...o); P(t, ...p);
    desliga = t;
    const forte = Math.random() < 0.7;
    const h = forte ? R(18, 30) : R(5, 10);
    pulo.push([t, 0, 1, 1], [t + 150, -h, 0.99, 1.02], [t + 300, 0, 1.03, 0.97], [t + 380, 0, 1, 1]);
    if (forte) {
      /* susto: olhos arregalados */
      P(t + 90, ACORDA[0], 0, ACORDA[1]); O(t + 90, 0, -3); C(t + 120, 0, -1, 0);
      t += R(280, 380);
      P(t, ACORDA[0], 0, ACORDA[1]);
      /* olha para os lados assustado */
      let lado = sinal();
      const n = Math.random() < 0.55 ? 2 : 3;
      for (let i = 0; i < n; i++) {
        t += R(100, 150);
        const gx = lado * R(12, 16), gy = R(-4, 0), gr = lado * R(3, 5);
        O(t, gx, gy); C(t, lado * 2, -1, gr); P(t, ACORDA[0], 0, ACORDA[1]);
        t += R(200, 450);
        O(t, gx, gy); C(t, lado * 2, -1, gr); P(t, ACORDA[0], 0, ACORDA[1]);
        lado = -lado;
      }
      /* balança a cabeça rápido */
      let amp = R(7, 10);
      let s = sinal();
      const k = 4 + Math.floor(Math.random() * 3);
      for (let j = 0; j < k; j++) {
        t += R(65, 95);
        C(t, s * 1.5, 0, s * amp); O(t, s * 4, -1);
        amp *= R(0.72, 0.88);
        s = -s;
      }
      t += R(80, 120);
      C(t, 0, 0, 0); O(t, 0, 0); P(t, ACORDA[0], 0, ACORDA[1]);
      /* relaxa os olhos de volta ao sonolento */
      t += R(350, 600);
      P(t, 0, 0, 0); O(t, R(-3, 3), 1);
    } else {
      /* só uma cabeceada: abre metade do olho, olha meio perdido e volta a cair */
      P(t + 120, -10, 0, 10); O(t + 120, R(-6, 6), 0); C(t + 150, 0, 0, 0);
      t += R(600, 1100);
      P(t, -8, 0, 8); O(t, R(-6, 6), 1);
    }
  }

  /* vai fechando os olhos devagar, afundando junto com o corpo, até dormir */
  const giro = sinal() * R(6, 12);
  const fim: [number, number, number] = [DORME[0], giro, DORME[1]];
  const c: [number, number, number] = [R(-2, 2), R(4, 6), giro * 0.45];
  const o: [number, number] = [R(-3, 3), 3];
  const D = R(3600, 5800); // adormece devagar
  if (Math.random() < 0.4) {
    /* luta contra o sono: quase fecha, abre um pouco e fecha de vez */
    const m = t + D * 0.45;
    P(m, fim[0] * 0.6, giro * 0.5, fim[2] * 0.7); C(m, c[0] * 0.5, c[1] * 0.6, c[2] * 0.5); O(m, o[0] * 0.5, 2);
    P(m + D * 0.12, -6, giro * 0.2, 4); C(m + D * 0.12, c[0] * 0.3, c[1] * 0.2, c[2] * 0.2);
  } else {
    P(t + D * 0.5, fim[0] * 0.5, giro * 0.5, fim[2] * 0.5); C(t + D * 0.5, c[0] * 0.5, c[1] * 0.5, c[2] * 0.5);
  }
  t += D;
  C(t, ...c); O(t, ...o); P(t, ...fim);
  estado.dormindo = true;
  estado.pose = { c, o, p: fim };

  const dur = t;
  const salto: Keyframe[] = [{ offset: 0, transform: "translate(0px, 0px) scale(1, 1)" }];
  const lift: Keyframe[] = [{ offset: 0, transform: "translate(0px, 0px)" }];
  pulo.forEach(([m, y, sx, sy], i) => {
    const easing = i === 0 ? SOBE : i === 1 ? DESCE : POUSA;
    salto.push({ offset: m / dur, transform: `translate(0px, ${y}px) scale(${sx}, ${sy})`, easing });
    lift.push({ offset: m / dur, transform: `translate(0px, ${y * 0.3}px)`, easing });
  });
  salto.push({ offset: 1, transform: "translate(0px, 0px) scale(1, 1)" });
  lift.push({ offset: 1, transform: "translate(0px, 0px)" });
  const norm = <T extends number[]>(l: T[]) => l.map((p) => [p[0] / dur, ...p.slice(1)] as T);
  return {
    dur,
    corpo: norm(corpo), olhar: norm(olhar), palpebras: norm(palpebras),
    salto, lift,
    zzzLiga: (t - R(0, 250)) / dur,
    zzzDesliga: desliga !== undefined ? desliga / dur : undefined,
  };
}

/* Pequenas variações em cada cena escrita à mão, para nada se repetir igualzinho:
   os momentos andam um pouco, sem trocar de ordem, e cada ponto fica um tiquinho maior ou menor. */
function variar<T extends number[]>(pts: T[]): T[] {
  const out = pts.map((p) => [...p] as T);
  for (let i = 1; i < out.length - 1; i++) {
    const gap = Math.min(out[i][0] - out[i - 1][0], out[i + 1][0] - out[i][0]);
    out[i][0] += (Math.random() - 0.5) * Math.min(0.04, gap * 0.6);
  }
  out.forEach((p, i) => {
    if (i === 0) return;
    const m = 0.85 + Math.random() * 0.3;
    for (let j = 1; j < p.length; j++) p[j] *= m;
  });
  return out;
}

const CENAS: Record<Humor, Cena[]> = {
  /* Normal: olho inteiro, olha ao redor e às vezes fica quietinho */
  normal: [
    { peso: 4, gerar: olharAleatorio({ paleta: PALETA_NORMAL, alvos: [2, 4], mover: 260, parar: [700, 1800], acopla: 0.3 }) },
    { peso: 1.5, gerar: olharAleatorio({ paleta: PALETA_NORMAL, alvos: [3, 5], mover: 170, parar: [200, 500], acopla: 0.3 }) }, // olhada rápida
    { peso: 1.2, dur: 3000, // quietinho, só respira
      corpo: [[0, 0, 0, 0], [0.25, 0, -3, 1.2], [0.5, 0, 0, -1.2], [0.75, 0, -3, 1.2], [1, 0, 0, 0]] },
    { peso: 1, dur: 3200, // curioso: inclina o corpo e olha para cima
      olhar: [[0, 0, 0], [0.15, -16, -3], [0.5, -16, -3], [0.62, 10, -10], [0.85, 10, -10], [1, 10, -10]],
      corpo: [[0, 0, 0, 0], [0.18, -5, 0, -8], [0.5, -5, 0, -8], [0.65, 3, -1, 4], [0.85, 3, -1, 4], [1, 3, -1, 4]] },
    { peso: 1, dur: 3400, // hã? aperta os olhos desconfiado olhando de lado e depois relaxa
      olhar: [[0, 0, 0], [0.12, 13, 2], [0.62, 13, 2], [0.75, 0, 0], [1, 0, 0]],
      corpo: [[0, 0, 0, 0], [0.16, 2, 1, 5], [0.62, 2, 1, 5], [0.8, 0, 0, 0], [1, 0, 0, 0]],
      palpebras: [[0, 0, 0, 0], [0.14, 18, 0, -10], [0.6, 18, 0, -10], [0.72, 0, 0, 0], [1, 0, 0, 0]] },
  ],

  /* Feliz parado: olho em arco grande, corpo alto e animado, mas sem sair do chão.
     Fica esperando alguma coisa, balançando, quicando no lugar e olhando em volta. */
  feliz: [
    { peso: 3, gerar: olharAleatorio({ paleta: PALETA_FELIZ, alvos: [1, 2], mover: 380, parar: [1200, 2600], acopla: 0.3 }) }, // esperando
    { peso: 2, dur: 3400, // balançando de alegria
      corpo: [[0, 0, 0, 0], [0.15, -9, 0, -9], [0.35, 9, 0, 9], [0.55, -9, 0, -9], [0.75, 9, 0, 9], [0.9, 0, 0, 0], [1, 0, 0, 0]],
      olhar: [[0, 0, 0], [0.15, -8, -3], [0.35, 8, -3], [0.55, -8, -3], [0.75, 8, -3], [0.9, 0, -3], [1, 0, -3]] },
    { peso: 1.5, dur: 2200, // quica no lugar, sem sair do chão
      corpo: [[0, 0, 0, 0], [0.12, 0, -6, 2], [0.24, 0, 0, 0], [0.36, 0, -6, -2], [0.48, 0, 0, 0], [0.6, 0, -6, 2], [0.72, 0, 0, 0], [1, 0, 0, 0]],
      olhar: [[0, 0, 0], [0.2, 0, -7], [0.9, 0, -7], [1, 0, -7]],
      palpebras: [[0, 0, 0, 0], [0.12, 0, 0, -5], [0.24, 0, 0, 0], [0.36, 0, 0, -5], [0.48, 0, 0, 0], [0.6, 0, 0, -5], [0.72, 0, 0, 0], [1, 0, 0, 0]] },
    { peso: 1, dur: 2000, // tremidinha de alegria
      corpo: [[0, 0, 0, 0], [0.1, 0, -5, 5], [0.2, 0, 0, -5], [0.3, 0, -5, 5], [0.4, 0, 0, -5], [0.5, 0, -5, 5], [0.6, 0, 0, -5], [0.7, 0, -3, 3], [0.8, 0, 0, 0], [1, 0, 0, 0]],
      olhar: [[0, 0, 0], [0.2, 0, -6], [0.8, 0, -6], [1, 0, -6]],
      palpebras: [[0, 0, 0, 0], [0.1, 0, 0, -8], [0.7, 0, 0, -8], [0.85, 0, 0, 0], [1, 0, 0, 0]] }, // ri apertando os olhos
    { peso: 1.5, gerar: olharAleatorio({ paleta: PALETA_FELIZ, alvos: [2, 3], mover: 260, parar: [500, 1100], acopla: 0.4, oposto: true }) }, // olha em volta sorrindo
    { peso: 1, dur: 2800, // rodadinha
      corpo: [[0, 0, 0, 0], [0.2, 5, -6, 14], [0.5, -5, -6, -14], [0.8, 0, 0, 0], [1, 0, 0, 0]],
      olhar: [[0, 0, 0], [0.2, 10, -2], [0.5, -10, -2], [0.8, 0, 0], [1, 0, 0]] },
  ],

  /* Feliz pulando: pulos com amassar, balanço no ar e deslocamento para os lados */
  pulando: [
    { dur: 5000, ...P3, // três pulinhos
      olhar: [[0, 0, 0], [0.12, 0, -6], [0.26, 0, 0], [0.38, 0, -6], [0.52, 0, 0], [1, 0, 0]] },
    { dur: 3000, salto: P_ALTO.salto, lift: P_ALTO.lift, // pulo alto com balangada no ar e depois
      corpo: [[0, 0, 0, 0], [0.12, 0, 0, 0], [0.2, 0, 0, -8], [0.3, 0, 0, 10], [0.42, 0, 0, -6], [0.5, 0, 0, 0], [0.6, 0, 0, 4], [0.7, 0, 0, -3], [0.8, 0, 0, 0], [1, 0, 0, 0]],
      olhar: [[0, 0, 0], [0.3, 0, -8], [0.55, 0, 0], [1, 0, 0]] },
    { dur: 4400, ...P_LATERAIS, // pulinhos de lado a lado
      olhar: [[0, 0, 0], [0.2, -10, -4], [0.4, 10, -4], [0.6, -10, -4], [0.8, 10, -4], [0.95, 0, 0], [1, 0, 0]] },
    { dur: 2600, ...P_RAPIDOS, // pulinhos rápidos
      olhar: [[0, 0, 0], [0.2, 0, -5], [0.8, 0, -5], [1, 0, 0]] },
  ],

  /* Triste: cabisbaixo, contraído, mexe pouco e devagar */
  triste: [
    { peso: 4, gerar: olharAleatorio({ paleta: PALETA_TRISTE, alvos: [1, 2], mover: 500, parar: [1500, 3500], acopla: 0.25 }) },
    { peso: 2, dur: 3600, // suspiro
      corpo: [[0, 0, 0, 0], [0.35, 0, -3, 0], [0.6, 0, 4, -1], [0.85, 0, 0, 0], [1, 0, 0, 0]],
      olhar: [[0, 0, 0], [0.5, 0, 5], [1, 0, 5]],
      palpebras: [[0, 0, 0, 0], [0.35, -3, 0, 0], [0.62, 10, 0, -4], [0.85, 4, 0, 0], [1, 0, 0, 0]] }, // os olhos pesam no suspiro
    { peso: 1, dur: 4200, // balanço lento
      corpo: [[0, 0, 0, 0], [0.25, -3, 0, -4], [0.5, 0, 0, 0], [0.75, 3, 0, 4], [1, 0, 0, 0]],
      olhar: [[0, 0, 0], [0.25, -5, 2], [0.75, 5, 2], [1, 5, 2]] },
  ],

  /* Pensativo: vira para um lado, fica parado pensando, e prefere ir para o lado oposto depois */
  pensativo: [
    { peso: 4, gerar: olharAleatorio({ paleta: PALETA_PENSATIVO, alvos: [1, 2], mover: 450, parar: [2500, 4500], acopla: 0.6, oposto: true }) },
    { peso: 1, dur: 5500, // inclina a cabeça e fica assim
      corpo: [[0, 0, 0, 0], [0.2, -4, 0, -12], [0.78, -4, 0, -12], [1, -4, 0, -12]],
      olhar: [[0, 0, 0], [0.2, -10, -5], [0.78, -10, -5], [1, -10, -5]],
      palpebras: [[0, 0, 0, 0], [0.22, 6, 0, -6], [0.78, 6, 0, -6], [0.92, 0, 0, 0], [1, 0, 0, 0]] }, // aperta os olhos pensando
    { peso: 1, dur: 3000, // hmm, e tem uma ideia: os olhos abrem de repente
      corpo: [[0, 0, 0, 0], [0.5, 0, -2, 0], [0.72, 0, -4, 0], [1, 0, 0, 0]],
      olhar: [[0, 0, 0], [0.5, 4, -8], [0.7, 0, -3], [1, 0, -3]],
      palpebras: [[0, 0, 0, 0], [0.5, 4, 0, -3], [0.66, 4, 0, -3], [0.72, -20, 0, 0], [0.9, -20, 0, 0], [1, 0, 0, 0]] },
  ],
  /* Cúmplice: olha para você e dá uma piscadinha de um olho só, como quem guarda um segredo. Bom para cupom e promoção. */
  cumplice: [
    { peso: 4, dur: 3400, // olha para você e pisca
      corpo: [[0, 0, 0, 0], [0.2, 0, -2, 0], [1, 0, -2, 0]],
      olhar: [[0, 0, 0], [0.15, 0, -1], [1, 0, -1]],
      palpebras: [[0, 0, 0, 0], [0.22, 0, 0, 0], [0.27, -10, 0, 0], [0.34, 0, 0, 0], [1, 0, 0, 0]], // ergue o olhar antes de piscar
      piscadinha: [{ lado: "sorte", em: 0.4 }] },
    { peso: 2.5, dur: 3600, // inclina a cabeça e pisca para você
      corpo: [[0, 0, 0, 0], [0.25, 3, -2, 7], [1, 3, -2, 7]],
      olhar: [[0, 0, 0], [0.2, 0, -1], [1, 0, -1]],
      piscadinha: [{ lado: "sorte", em: 0.5 }] },
    { peso: 2, dur: 3800, // desvia o olhar, volta a olhar para você e pisca
      corpo: [[0, 0, 0, 0], [0.2, -3, 0, -6], [0.45, -3, 0, -6], [0.58, 0, -2, 0], [1, 0, -2, 0]],
      olhar: [[0, 0, 0], [0.18, -13, -4], [0.45, -13, -4], [0.56, 0, -1], [1, 0, -1]],
      piscadinha: [{ lado: "sorte", em: 0.68 }] },
    { peso: 1.5, dur: 3600, // piscadinha dupla, uma de cada vez
      corpo: [[0, 0, 0, 0], [0.2, -3, -1, -6], [1, -3, -1, -6]],
      olhar: [[0, 0, 0], [0.15, 0, -1], [1, 0, -1]],
      piscadinha: [{ lado: "esq", em: 0.25 }, { lado: "dir", em: 0.6 }] },
    { peso: 2, gerar: olharAleatorio({ paleta: PALETA_CUMPLICE, alvos: [1, 2], mover: 480, parar: [1300, 2800], acopla: 0.35 }) },
    { peso: 1.5, dur: 4200, // balanço malandro
      corpo: [[0, 0, 0, 0], [0.25, -4, -1, -4], [0.5, 0, 0, 0], [0.75, 4, -1, 4], [1, 0, -1, 0]],
      olhar: [[0, 0, 0], [0.25, -8, -2], [0.75, 8, -2], [1, 0, -1]] },
  ],

  /* Confuso: não entendeu. Inclina a cabeça, uma pálpebra mais alta que a outra, olha duas vezes. Bom para busca sem resultado. */
  confuso: [
    { peso: 3, gerar: olharAleatorio({ paleta: PALETA_CONFUSO, alvos: [2, 3], mover: 260, parar: [700, 1500], acopla: 0.5, oposto: true }) },
    { peso: 2.5, dur: 4200, // inclina a cabeça para um lado e depois para o outro
      corpo: [[0, 0, 0, 0], [0.2, -3, 0, -10], [0.45, -3, 0, -10], [0.62, 3, 0, 10], [0.88, 3, 0, 10], [1, 3, 0, 10]],
      olhar: [[0, 0, 0], [0.2, -6, -6], [0.45, -6, -6], [0.62, 6, -6], [1, 6, -6]] },
    { peso: 2, dur: 3000, // olha duas vezes, como quem não acredita
      olhar: [[0, 0, 0], [0.08, 15, 1], [0.25, 15, 1], [0.33, 0, 0], [0.45, 0, 0], [0.52, 16, 1], [1, 16, 1]],
      corpo: [[0, 0, 0, 0], [0.08, 2, 0, 4], [0.25, 2, 0, 4], [0.33, 0, 0, 0], [0.45, 0, 0, 0], [0.52, 4, -1, 8], [1, 4, -1, 8]],
      palpebras: [[0, 0, 0, 0], [0.45, 0, 0, 0], [0.52, -10, 0, 0], [0.8, -10, 0, 0], [1, 0, 0, 0]] },
    { peso: 1.5, dur: 3400, // hã? aperta os olhos tentando entender
      olhar: [[0, 0, 0], [0.15, 0, -2], [1, 0, -2]],
      corpo: [[0, 0, 0, 0], [0.15, 0, 2, -6], [0.7, 0, 2, -6], [1, 0, 0, -3]],
      palpebras: [[0, 0, 0, 0], [0.15, 10, 0, -10], [0.7, 10, 0, -10], [0.85, 0, 0, 0], [1, 0, 0, 0]] },
  ],

  /* Atento: ouvindo o visitante. Cabeça inclinada para você, como quem aproxima o ouvido, olhos grandes e redondos,
     fixos em você, quase sem piscar, e de vez em quando concorda com a cabeça. */
  atento: [
    { peso: 4, gerar: olharAleatorio({ paleta: PALETA_ATENTO, alvos: [1, 2], mover: 220, parar: [1200, 2400], acopla: 0.3 }) },
    { peso: 2.5, dur: 2600, // ahã: concorda com a cabeça
      corpo: [[0, 0, 0, 0], [0.2, 0, 3, 0], [0.35, 0, -1, 0], [0.5, 0, 3, 0], [0.65, 0, 0, 0], [1, 0, 0, 0]],
      olhar: [[0, 0, 0], [0.2, 0, 1], [0.35, 0, -1], [0.5, 0, 1], [0.65, 0, 0], [1, 0, 0]] },
    { peso: 2, dur: 3200, // inclina ainda mais, interessado
      corpo: [[0, 0, 0, 0], [0.25, 2, -1, 6], [0.8, 2, -1, 6], [1, 1, 0, 2]],
      olhar: [[0, 0, 0], [0.25, 1, -1], [1, 1, -1]] },
    { peso: 1.5, dur: 2400, // chega um pouquinho mais perto
      corpo: [[0, 0, 0, 0], [0.3, 0, -4, 0], [0.8, 0, -4, 0], [1, 0, -2, 0]],
      olhar: [[0, 0, 0], [0.3, 0, -2], [1, 0, -2]] },
  ],

  /* Digitando: está escrevendo a resposta. Olha para baixo, para o teclado, lendo a linha aos pulinhos,
     e de vez em quando levanta os olhos para conferir com você e volta a escrever. */
  digitando: [
    { peso: 4, gerar: digitar },
    { peso: 1.5, dur: 2400, // levanta os olhos, confere com você e volta a escrever
      olhar: [[0, 0, 0], [0.15, 0, -12], [0.55, 0, -12], [0.7, 0, 0], [1, 0, 0]],
      palpebras: [[0, 0, 0, 0], [0.15, -12, 0, 0], [0.55, -12, 0, 0], [0.7, 0, 0, 0], [1, 0, 0, 0]],
      corpo: [[0, 0, 0, 0], [0.15, 0, -2, 0], [0.55, 0, -2, 0], [0.7, 0, 0, 0], [1, 0, 0, 0]] },
  ],

  /* Chamando: "oi, ei!". Olhos grandes e redondos olhando para você, que viram arco de sorriso enquanto ele acena e pula. */
  chamando: [
    { peso: 3, dur: 2400, ...P_DOIS, // pulinhos sorrindo para você
      olhar: [[0, 0, 0], [0.1, 0, -3], [1, 0, -3]],
      palpebras: [[0, 0, 0, 0], [0.1, 0, 0, -55], [0.75, 0, 0, -55], [0.9, 0, 0, 0], [1, 0, 0, 0]] },
    { peso: 3, dur: 2800, // aceno: balança de um lado para o outro sorrindo
      corpo: [[0, 0, 0, 0], [0.12, -4, -2, -12], [0.27, 4, -2, 12], [0.42, -4, -2, -12], [0.57, 4, -2, 12], [0.72, 0, 0, 0], [1, 0, 0, 0]],
      olhar: [[0, 0, 0], [0.12, 0, -2], [1, 0, -2]],
      palpebras: [[0, 0, 0, 0], [0.1, 0, 0, -55], [0.68, 0, 0, -55], [0.82, 0, 0, 0], [1, 0, 0, 0]] },
    { peso: 2, dur: 3000, // espia: se inclina de lado e olha para você
      corpo: [[0, 0, 0, 0], [0.2, -8, 0, -14], [0.7, -8, 0, -14], [0.85, 0, 0, 0], [1, 0, 0, 0]],
      olhar: [[0, 0, 0], [0.2, 6, -2], [0.7, 6, -2], [0.85, 0, 0], [1, 0, 0]],
      piscar: [0.55] },
    { peso: 1.5, dur: 2200, // ei! se estica para chamar atenção, olhando direto para você
      corpo: [[0, 0, 0, 0], [0.15, 0, -8, 0], [0.5, 0, -8, 0], [0.7, 0, 0, 0], [1, 0, 0, 0]],
      olhar: [[0, 0, 0], [0.15, 0, -4], [0.5, 0, -4], [1, 0, 0]] },
  ],

  /* Agradecido: carinho depois da compra, sem a euforia do pulando. Olhos abertos e quentes, com um sorriso suave embaixo,
     olhando para você. Faz uma reverência, acena com a cabeça como quem diz obrigado e solta coraçõezinhos. */
  agradecido: [
    { peso: 3, dur: 3600, // reverência: se curva fechando os olhos num sorriso, levanta, olha para você e solta um coração
      corpo: [[0, 0, 0, 0], [0.25, 0, 7, 0], [0.5, 0, 7, 0], [0.7, 0, -2, 0], [0.85, 0, 0, 0], [1, 0, 0, 0]],
      olhar: [[0, 0, 0], [0.25, 0, 5], [0.5, 0, 5], [0.7, 0, -2], [1, 0, -1]],
      palpebras: [[0, 0, 0, 0], [0.22, 10, 0, -20], [0.52, 10, 0, -20], [0.66, 0, 0, 0], [1, 0, 0, 0]],
      coracoes: [0.68] },
    { peso: 2.5, dur: 2800, // coraçõezinhos: aperta os olhos de alegria e solta três corações
      corpo: [[0, 0, 0, 0], [0.15, 0, -3, 3], [0.3, 0, 0, -3], [0.45, 0, -3, 3], [0.6, 0, 0, 0], [1, 0, 0, 0]],
      olhar: [[0, 0, -2], [1, 0, -2]],
      palpebras: [[0, 0, 0, 0], [0.12, 0, 0, -20], [0.65, 0, 0, -20], [0.8, 0, 0, 0], [1, 0, 0, 0]],
      coracoes: [0.12, 0.3, 0.48] },
    { peso: 2.5, dur: 2600, // obrigado: duas acenadas de cabeça olhando para você
      corpo: [[0, 0, 0, 0], [0.2, 0, 4, 0], [0.35, 0, 0, 0], [0.55, 0, 4, 0], [0.7, 0, 0, 0], [1, 0, 0, 0]],
      olhar: [[0, 0, 0], [0.2, 0, 3], [0.35, 0, -1], [0.55, 0, 3], [0.7, 0, -1], [1, 0, -1]] },
    { peso: 2, dur: 4200, // balança devagar, contente, olhando para você
      corpo: [[0, 0, 0, 0], [0.3, -3, -1, -5], [0.65, 3, -1, 5], [1, 0, 0, 0]],
      olhar: [[0, 0, -1], [1, 0, -1]] },
  ],

  /* Surpreso: olhos arregalados, leva um susto e olha ao redor */
  surpreso: [
    { peso: 3, dur: 2800, ...P_SUSTO, // susto: fecha os olhos com o tranco e eles abrem de uma vez
      olhar: [[0, 0, 0], [0.2, 0, -4], [1, 0, -4]],
      palpebras: [[0, 0, 0, 0], [0.04, 58, 0, -28], [0.13, 0, 0, 0], [1, 0, 0, 0]] },
    { peso: 3, gerar: olharAleatorio({ paleta: PALETA_SURPRESO, alvos: [2, 3], mover: 170, parar: [500, 1200], acopla: 0.4 }) },
    { peso: 2, dur: 2600, // paralisado, tremendo de leve
      corpo: [[0, 0, 0, 0], [0.1, 0, 0, 2], [0.2, 0, 0, -2], [0.3, 0, 0, 2], [0.4, 0, 0, -2], [0.5, 0, 0, 1], [0.7, 0, 0, 0], [1, 0, 0, 0]],
      olhar: [[0, 0, 0], [0.15, 0, -3], [1, 0, -3]] },
  ],

  /* Sonolento: pálpebras pesadas, afunda aos poucos, fecha os olhos e leva um tranco */
  sonolento: [
    { gerar: (_a, estado) => cochilo(estado) },
  ],
};

/* Personalidade de cada humor: quanta energia, quão rápido e quanto espera entre as cenas.
   A energia é sorteada a cada cena. O feliz tem um arco: empolga, cansa, fica mais calmo e volta. */
const ciclo = (niveis: number[]) => () => {
  let i = 0;
  return () => niveis[i++ % niveis.length] * (0.9 + Math.random() * 0.2);
};
const menor = (a: number) => Math.min(a, 1);

interface Jeito {
  energia: () => () => number;
  vel: (a: number) => number;                 // multiplicador da duração
  pausa: (a: number) => [number, number];     // espera depois da cena, em ms
}
/* Do mais calmo ao mais agitado: triste e sonolento, agradecido e pensativo, normal, atento, cúmplice e confuso,
   digitando e surpreso, feliz, chamando e pulando. Quanto mais agitado, mais rápido toca cada cena e menos espera
   entre uma e outra, então o ciclo fica curto e elétrico. Os calmos tocam devagar e esperam mais, num ciclo longo. */
const JEITOS: Record<Humor, Jeito> = {
  triste: {
    energia: () => () => 0.18 + Math.random() * 0.1,
    vel: () => 2.3,
    pausa: () => [900, 2400],
  },
  sonolento: {
    energia: () => () => 0.9 + Math.random() * 0.2,
    vel: () => 1, // o cochilo já vem com o próprio ritmo: lento para dormir, rápido no susto
    pausa: () => [0, 0],
  },
  agradecido: {
    energia: () => () => 0.5 + Math.random() * 0.2,
    vel: () => 1.6,
    pausa: () => [700, 1800],
  },
  pensativo: {
    energia: () => () => 0.75 + Math.random() * 0.2,
    vel: () => 1.35,
    pausa: () => [600, 1600],
  },
  normal: {
    energia: () => () => (Math.random() < 0.12 ? 0.8 : 0.25 + Math.random() * 0.2),
    vel: () => 1.3,
    pausa: () => [400, 1300],
  },
  atento: {
    energia: () => () => 0.4 + Math.random() * 0.2,
    vel: () => 1.15,
    pausa: () => [400, 1000],
  },
  cumplice: {
    energia: () => () => 0.55 + Math.random() * 0.25,
    vel: () => 1.15,
    pausa: () => [400, 1100],
  },
  confuso: {
    energia: () => () => 0.6 + Math.random() * 0.25,
    vel: () => 1.05,
    pausa: () => [300, 900],
  },
  digitando: {
    energia: () => () => 0.6 + Math.random() * 0.2,
    vel: () => 0.85,
    pausa: () => [0, 200],
  },
  surpreso: {
    energia: () => () => 0.7 + Math.random() * 0.3,
    vel: () => 0.85,
    pausa: () => [100, 450],
  },
  /* feliz e pulando têm um arco: empolgados ficam rapidíssimos, cansados desaceleram e esperam mais */
  feliz: {
    energia: ciclo([0.8, 1.2, 1, 0.7, 0.45, 0.35, 0.6, 1.1, 1.3]),
    vel: (a) => 1.45 - 0.75 * Math.min(a, 1.2),
    pausa: (a) => [50 + (1 - menor(a)) * 500, 200 + (1 - menor(a)) * 1400],
  },
  chamando: {
    energia: () => () => 0.8 + Math.random() * 0.3,
    vel: () => 0.8,
    pausa: () => [100, 450],
  },
  pulando: {
    energia: ciclo([0.6, 1.1, 1, 0.7, 0.35, 0.2, 0.5, 1.15]),
    vel: (a) => 1.25 - 0.5 * Math.min(a, 1.2),
    pausa: (a) => [60 + (1 - menor(a)) * 800, 250 + (1 - menor(a)) * 1800],
  },
};

/* O mesmo ritmo vale para o resto: de quanto em quanto tempo ele pisca, quão lenta é a piscada
   e quanto tempo leva a troca para esse humor. Os calmos piscam devagar e espaçado e entram devagar,
   os agitados piscam mais e mudam de cara na hora. */
const RITMO: Record<Humor, { piscar: [number, number]; piscada: number; troca: number }> = {
  triste: { piscar: [3500, 6500], piscada: 1.6, troca: 1.5 },
  sonolento: { piscar: [3500, 6000], piscada: 1.9, troca: 1.6 },
  agradecido: { piscar: [3000, 5200], piscada: 1.35, troca: 1.25 },
  pensativo: { piscar: [3000, 5500], piscada: 1.2, troca: 1.15 },
  normal: { piscar: [2200, 4200], piscada: 1, troca: 1 },
  atento: { piscar: [4500, 8000], piscada: 1, troca: 0.9 },     // prestando atenção, quase não pisca
  cumplice: { piscar: [2500, 4500], piscada: 1, troca: 1 },
  confuso: { piscar: [2000, 3800], piscada: 1, troca: 0.85 },
  digitando: { piscar: [2000, 3600], piscada: 0.9, troca: 0.75 },
  surpreso: { piscar: [3000, 5500], piscada: 0.8, troca: 0.55 }, // arregalado pisca pouco, e o susto é instantâneo
  feliz: { piscar: [1700, 3200], piscada: 0.9, troca: 0.8 },
  chamando: { piscar: [1700, 3000], piscada: 0.85, troca: 0.7 },
  pulando: { piscar: [1600, 3000], piscada: 0.85, troca: 0.7 },
};

/* Flutuar: um vai e vem lento e contínuo do corpo inteiro, por cima de qualquer cena, para ele nunca ficar preso a um eixo.
   x e y em unidades do desenho, giro em graus, período em ms. */
const FLUTUA: Record<Humor, { x: number; y: number; r: number; ms: number }> = {
  triste: { x: 3, y: 5, r: 1, ms: 11000 },
  sonolento: { x: 6, y: 9, r: 2.5, ms: 12000 },
  agradecido: { x: 7, y: 10, r: 2.5, ms: 9000 },
  pensativo: { x: 8, y: 10, r: 2.5, ms: 8500 },
  normal: { x: 8, y: 11, r: 2.5, ms: 6500 },
  atento: { x: 4, y: 6, r: 1.2, ms: 7000 },
  cumplice: { x: 9, y: 11, r: 3, ms: 6000 },
  confuso: { x: 6, y: 9, r: 2.5, ms: 5800 },
  digitando: { x: 5, y: 7, r: 1.5, ms: 4000 },
  surpreso: { x: 4, y: 6, r: 1.5, ms: 3800 },
  feliz: { x: 10, y: 14, r: 3.2, ms: 4200 },
  chamando: { x: 10, y: 14, r: 3.5, ms: 3400 },
  pulando: { x: 6, y: 8, r: 2, ms: 3600 },
};

const resolve = <T,>(g: Gen<T> | undefined, a: number): T | undefined =>
  typeof g === "function" ? (g as (a: number) => T)(a) : g;

type Camada = "chapeuSegue" | "chapeuCai" | "pose" | "cor0" | "cor1" | "cor2" | "zzz0" | "zzz1" | "zzz2" | "zzz3" | "zzz4" | "palpEsq" | "palpDir" | "palpBaixoEsq" | "palpBaixoDir" | "salto" | "lift" | "balanco" | "parEsq" | "parDir" | "olharEsq" | "olharDir" | "piscarEsq" | "piscarDir" | "baixoEsq" | "baixoDir";

/* Toca uma cena a partir de onde o Cluvino está agora e fica onde a cena termina.
   O primeiro ponto da cena é descartado e trocado pela posição atual, então nunca há tranco.
   `entrada` alonga o primeiro movimento, para a troca de humor ser suave. */
function rodar(el: SVGGElement | null, frames: Keyframe[] | null, dur: number, entrada: number): Promise<void> {
  if (!el) return Promise.resolve();
  const atual = getComputedStyle(el).transform;
  if (!frames) {
    if (entrada <= 0) return Promise.resolve(); // sem movimento nesta camada, fica como está
    el.getAnimations().forEach((a) => a.cancel());
    const volta = el.animate([{ transform: atual }, { transform: "none" }], { duration: entrada, easing: SUAVE, fill: "forwards" });
    return volta.finished.then(() => volta.cancel()).catch(() => undefined);
  }
  el.getAnimations().forEach((a) => a.cancel());
  const total = dur + entrada;
  const lista: Keyframe[] = [
    { offset: 0, transform: atual, easing: frames[0].easing },
    ...frames
      .filter((f) => (f.offset as number) > 0)
      .map((f) => ({ ...f, offset: ((f.offset as number) * dur + entrada) / total })),
  ];
  return el.animate(lista, { duration: total, fill: "forwards" }).finished.then(() => undefined).catch(() => undefined);
}

/* Pálpebras: a pose do humor vem do CSS. Por cima dela há duas camadas somadas:
   a do sono, que as cenas movem e que fica onde a cena termina, e a passageira,
   usada pelo piscar e pela piscadinha, que sempre sai de zero e volta a zero.
   Assim nada dá salto, mesmo no meio de uma troca de humor. */
const posY = (el: Element | null) => (el ? new DOMMatrix(getComputedStyle(el).transform).f : 0);
const alturaReal = (el: Element) => posY(el.parentElement) + posY(el.parentElement?.parentElement ?? null);

const palpCima = (pts: Palp[]): Keyframe[] =>
  pts.map(([offset, y, r]) => ({ offset, transform: `translateY(${y}px) rotate(${r}deg)`, easing: SUAVE }));
const palpBaixo = (pts: Palp[]): Keyframe[] =>
  pts.map(([offset, , , y]) => ({ offset, transform: `translate(0px, ${y}px)`, easing: SUAVE }));

/* Piscadinha de um olho só, como uma pessoa faz:
   o olho fecha rápido virando um arco fino de sorriso, porque a bochecha sobe junto, e não some de vez.
   O outro olho aperta um pouco por simpatia e os olhos sobem de leve com a bochecha.
   Fica fechado um instante, abre um tiquinho mais que o normal e assenta. */
function piscadinha(topo: SVGGElement | null, baixo: SVGGElement | null, outroTopo: SVGGElement | null, outroBaixo: SVGGElement | null,
  rosto: SVGGElement | null, lado: number, segura = 420) {
  if (!topo || !baixo) return;
  const fecha = 90, abre = 220, assenta = 160;
  const total = fecha + segura + abre + assenta;
  const o = (ms: number) => ms / total;
  const cima = alturaReal(topo);
  const desce = Math.max(-19, cima + 2) - cima;   // a de cima para logo acima do meio
  const sobe = 14 - alturaReal(baixo);            // a de baixo sobe até deixar só um arco fino
  const T = (v: number) => `translateY(${v}px)`;
  const B = (v: number) => `translate(0px, ${v}px)`;
  const piscar = (fn: (v: number) => string, v: number, aperta: number, passa: number): Keyframe[] => [
    { offset: 0, transform: fn(0), easing: EXPO_IN },
    { offset: o(fecha), transform: fn(v) },
    { offset: o(fecha + segura * 0.5), transform: fn(v + aperta), easing: EXPO_IO },
    { offset: o(fecha + segura), transform: fn(v), easing: EXPO_OUT },
    { offset: o(fecha + segura + abre), transform: fn(passa), easing: EXPO_IO },
    { offset: 1, transform: fn(0) },
  ];
  topo.animate(piscar(T, desce, 1, -4), { duration: total });
  baixo.animate(piscar(B, sobe, -2, 4), { duration: total });
  const junto = (fn: (v: number) => string, v: number): Keyframe[] => [
    { offset: 0, transform: fn(0), easing: EXPO_OUT },
    { offset: o(fecha + 30), transform: fn(v) },
    { offset: o(fecha + segura), transform: fn(v), easing: EXPO_IO },
    { offset: o(fecha + segura + abre), transform: fn(0) },
    { offset: 1, transform: fn(0) },
  ];
  outroTopo?.animate(junto(T, 3), { duration: total });
  outroBaixo?.animate(junto(B, -4), { duration: total });
  rosto?.animate(junto((v) => `translate(${lado * v * 0.6}px, ${-v}px)`, 2.5), { duration: total, composite: "add" });
}

/* Um Z: nasce pequeno perto do corpo, sobe balançando, cresce e some. Cada um com caminho e tempo próprios. */
function soltarZ(z: Element | null) {
  if (!z) return;
  const R = (x: number, y: number) => x + Math.random() * (y - x);
  const lado = Math.random() < 0.5 ? -1 : 1;
  const alto = R(70, 95);
  const cresce = R(1.3, 1.7);
  const k = (o: number, x: number, y: number, e: number, r: number, op: number): Keyframe =>
    ({ offset: o, transform: `translate(${x}px, ${y}px) scale(${e}) rotate(${r}deg)`, opacity: op });
  z.animate(
    [
      k(0, 0, 0, 0.4, R(-10, 10), 0),
      k(0.15, lado * R(2, 5), -alto * 0.14, 0.6, R(-8, 8), 1),
      k(0.45, -lado * R(3, 8), -alto * 0.42, 0.6 + (cresce - 0.6) * 0.45, R(-8, 8), 1),
      k(0.75, lado * R(4, 10), -alto * 0.72, 0.6 + (cresce - 0.6) * 0.75, R(-8, 8), 0.9),
      k(1, R(10, 20), -alto, cresce, R(-10, 10), 0),
    ],
    { duration: R(3000, 4200), easing: "cubic-bezier(.3, .6, .5, 1)" }, // sobe rápido e vai perdendo força
  );
}

/* Um coraçãozinho: nasce pequeno, dá um pulo de tamanho, sobe balançando e some */
function soltarCoracao(c: Element | null) {
  if (!c) return;
  const R = (x: number, y: number) => x + Math.random() * (y - x);
  const lado = Math.random() < 0.5 ? -1 : 1;
  const alto = R(40, 62);
  const k = (o: number, x: number, y: number, e: number, r: number, op: number): Keyframe =>
    ({ offset: o, transform: `translate(${x}px, ${y}px) scale(${e}) rotate(${r}deg)`, opacity: op });
  c.animate(
    [
      k(0, 0, 0, 0.2, 0, 0),
      k(0.12, lado * 2, -8, 1.2, -lado * 8, 1),
      k(0.24, lado * 3, -15, 0.95, lado * 6, 1),
      k(0.6, -lado * R(4, 8), -alto * 0.6, 1, -lado * 6, 1),
      k(1, lado * R(6, 12), -alto, 0.85, 0, 0),
    ],
    { duration: R(2200, 3000), easing: "cubic-bezier(.3, .6, .5, 1)" },
  );
}

/* Some na hora com os Zs que estão no ar, a partir de onde cada um está */
function apagarZs(zs: (Element | null)[]) {
  zs.forEach((z) => {
    if (!z || !z.getAnimations().length) return;
    const st = getComputedStyle(z);
    const de = { transform: st.transform, opacity: st.opacity };
    z.getAnimations().forEach((a) => a.cancel());
    z.animate([de, { transform: `${de.transform === "none" ? "" : de.transform} translate(0px, -6px) scale(1.25)`, opacity: 0 }], { duration: 180, easing: EXPO_OUT });
  });
}

/* ---------- Componente ---------- */

export interface CluvinoProps {
  forma?: Forma;
  /** coral, azul, verde, roxo, amarelo, rosa, ou qualquer cor CSS */
  cor?: string;
  humor?: Humor | HumorAntigo;
  /** os olhos acompanham o mouse, em qualquer humor menos o sonolento */
  seguirMouse?: boolean;
  /** coroa, capelo, bone, cartola, gorro, festa, ou qualquer chapéu registrado; sem isso fica sem chapéu */
  chapeu?: string | null;
  /** cor do chapéu e cor dos detalhes; sem isso usa as cores padrão de cada chapéu */
  corChapeu?: string;
  corDetalheChapeu?: string;
  /** largura em pixels */
  tamanho?: number;
  /** duração da transição entre humores, em milissegundos */
  transicao?: number;
  corOlho?: string;
  className?: string;
  /** Ponto da tela, em pixels, para onde ele deve olhar agora, como o destino de um voo. Com null ele volta às cenas do humor. */
  olharPara?: { x: number; y: number } | null;
}

export function Cluvino({
  forma = "balao",
  cor = "coral",
  humor: humorEntrada = "normal",
  seguirMouse = false,
  chapeu = null,
  corChapeu,
  corDetalheChapeu,
  tamanho = 96,
  transicao: transicaoBase = 900,
  corOlho = "#FFFFFF",
  className,
  olharPara = null,
}: CluvinoProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const humor = normalizarHumor(humorEntrada);
  /* a troca para um humor calmo é mais lenta, para um agitado é mais rápida */
  const transicao = Math.round(transicaoBase * RITMO[humor].troca);
  const humorAgora = useRef(humor);
  humorAgora.current = humor;
  const p = pegarForma(forma);
  const { y: ey, distancia: dx, tamanho: escalaOlho = 1 } = p.olhos;
  const [zx, zy] = p.zzz;
  const cauda = p.cauda === false ? null : typeof p.cauda === "string" ? p.cauda : CAUDA_PADRAO;
  const fill = pegarCor(cor);
  const alvo = useRef(olharPara);
  alvo.current = olharPara;
  const comAlvo = olharPara !== null;
  const modoSeguir = (seguirMouse || humorEntrada === "seguindo") && humor !== "sonolento" && !comAlvo;
  const refs = useRef<Partial<Record<Camada, SVGGElement | null>>>({});
  const ref = (c: Camada) => (el: SVGGElement | SVGPathElement | null) => { refs.current[c] = el as SVGGElement | null; };
  const svgRef = useRef<SVGSVGElement>(null);
  const corpoRef = useRef<SVGPathElement>(null);
  const olhoEsqRef = useRef<SVGGElement>(null);
  const olhoDirRef = useRef<SVGGElement>(null);
  const formaAtual = useRef<{ pts: number[]; ey: number; dx: number; s: number } | null>(null);
  /* chapéu: o que está na cabeça agora, onde fica e de que tamanho, para acompanhar o morph */
  const [chapeuMostrado, setChapeuMostrado] = useState<string | null>(pegarChapeu(chapeu) ? chapeu : null);
  const chapeuPosRef = useRef<SVGGElement>(null);
  const chapeuEntraRef = useRef<SVGGElement>(null);
  const chapeuPairaRef = useRef<SVGGElement>(null);
  const chapeuLugar = useRef({ y: 90, s: 1 });
  const temChapeu = useRef(false);
  /* só desenha o chapéu depois de estar na página, porque o tamanho dele é medido no navegador */
  const [montado, setMontado] = useState(false);
  useLayoutSeguro(() => { injetarEstilo(svgRef.current?.getRootNode()); setMontado(true); }, []);
  temChapeu.current = chapeuMostrado !== null;
  const chapeuDef = pegarChapeu(chapeuMostrado);
  const corBase = chapeuDef ? pegarCor(chapeuMostrado === chapeu && corChapeu ? corChapeu : chapeuDef.cor) : "#000";
  const corDetalhe = chapeuDef ? pegarCor(chapeuMostrado === chapeu && corDetalheChapeu ? corDetalheChapeu : chapeuDef.detalhe) : "#000";
  const corDoTom: Record<Tom, string> = { cor: corBase, escura: tom(corBase, -0.25), clara: tom(corBase, 0.3), detalhe: corDetalhe };
  const flutuaRef = useRef<SVGGElement>(null);
  const flutuaDe = useRef("none"); // onde a flutuação estava ao trocar de humor
  const mouse = useRef({ x: 0, y: 0, t: -1e9 });
  const dormindo = useRef(false); // dormindo, ele não pisca
  const piscarJa = useRef<() => void>(() => undefined); // pisca os dois olhos agora, usado pelas cenas
  const humorAntes = useRef(humor);

  useEffect(() => {
    const mover = (e: PointerEvent) => { mouse.current = { x: e.clientX, y: e.clientY, t: performance.now() }; };
    window.addEventListener("pointermove", mover, { passive: true });
    return () => window.removeEventListener("pointermove", mover);
  }, []);

  /* Flutuação contínua: um passeio lento por pontos sorteados, sempre saindo de onde ele está,
     então a troca de humor é suave e o movimento nunca se repete igual */
  useEffect(() => {
    const g = flutuaRef.current;
    if (!g || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const { x, y, r, ms } = FLUTUA[humor];
    let vivo = true;
    let fase = Math.random() * Math.PI * 2;
    let atual: Animation | undefined;
    const volta = (inicio: string) => {
      if (!vivo) return;
      const s = 0.7 + Math.random() * 0.45;
      const pontos: Keyframe[] = [{ transform: inicio === "none" ? "translate(0px, 0px) rotate(0deg) scale(1)" : inicio, easing: FLUIDO }];
      const n = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) {
        fase += 1.3 + Math.random() * 1.1;
        const px = Math.cos(fase) * x * s;
        const py = (Math.sin(fase) * 0.5 - 0.5) * y * s;
        const pr = Math.cos(fase + 1) * r * s;
        const ar = 1 + (Math.sin(fase * 1.7) * 0.5 + 0.5) * 0.018 * s; // respiração: cresce um tiquinho por igual, sem deformar
        pontos.push({ transform: `translate(${px}px, ${py}px) rotate(${pr}deg) scale(${ar})`, easing: FLUIDO });
      }
      const dur = Math.max(transicao, ms * (n / 4) * (0.8 + Math.random() * 0.5));
      atual = g.animate(pontos, { duration: dur, fill: "forwards" });
      atual.finished.then(() => volta(getComputedStyle(g).transform)).catch(() => undefined);
    };
    const inicio = flutuaDe.current;
    g.getAnimations().forEach((a) => a.cancel());
    volta(inicio);
    return () => { vivo = false; flutuaDe.current = getComputedStyle(g).transform; atual?.cancel(); };
  }, [humor, transicao]);

  /* Troca de forma animada: os pontos do corpo viajam até a nova forma, os olhos deslizam para o novo lugar,
     o corpo encolhe um tiquinho no meio da transformação e ele pisca enquanto muda */
  useLayoutSeguro(() => {
    const alvoForma = { pts: contorno(p), ey, dx, s: escalaOlho };
    const aplicar = (q: typeof alvoForma, encolhe = 0) => {
      const k = 1 - encolhe;
      const pts = encolhe ? q.pts.map((v, i) => CENTRO[i % 2] + (v - CENTRO[i % 2]) * k) : q.pts;
      corpoRef.current?.setAttribute("d", caminho(pts));
      olhoEsqRef.current?.setAttribute("transform", `translate(${200 - q.dx} ${q.ey}) scale(${q.s})`);
      olhoDirRef.current?.setAttribute("transform", `translate(${200 + q.dx} ${q.ey}) scale(${q.s})`);
      /* chapéu no alto da cabeça, do tamanho da cabeça ali em cima */
      /* flutua acima do ponto mais alto da cabeça, com um vão, sem encostar no corpo; o tamanho é sempre o mesmo */
      const topo = pts[1];
      chapeuLugar.current = { y: topo - 22, s: 1 };
      chapeuPosRef.current?.setAttribute("transform", `translate(200 ${chapeuLugar.current.y})`);
    };
    const de = formaAtual.current;
    if (!de || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      aplicar(alvoForma);
      formaAtual.current = alvoForma;
      return;
    }
    const dur = 850;
    const t0 = performance.now();
    const pisca = window.setTimeout(() => piscarJa.current(), dur * 0.3);
    let quadro = 0;
    const mix = (a: number, b: number, e: number) => a + (b - a) * e;
    const passo = (agora: number) => {
      const u = Math.min(1, (agora - t0) / dur);
      const e = expoIO(u);
      const q = {
        pts: de.pts.map((v, i) => mix(v, alvoForma.pts[i], e)),
        ey: mix(de.ey, alvoForma.ey, e), dx: mix(de.dx, alvoForma.dx, e), s: mix(de.s, alvoForma.s, e),
      };
      aplicar(q, 0.06 * Math.sin(Math.PI * u));
      formaAtual.current = q;
      if (u < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => { cancelAnimationFrame(quadro); window.clearTimeout(pisca); };
  }, [forma]);

  /* Troca de chapéu: o que está na cabeça pula fora e o novo cai do alto e assenta */
  useEffect(() => {
    const novo = pegarChapeu(chapeu) ? chapeu : null;
    if (novo === chapeuMostrado) return;
    const g = chapeuEntraRef.current;
    if (!g || !chapeuMostrado || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setChapeuMostrado(novo); return; }
    const sai = g.animate(
      [{ transform: "translate(0px, 0px) rotate(0deg)", opacity: 1 }, { transform: "translate(18px, -70px) rotate(25deg)", opacity: 0 }],
      { duration: 320, easing: EXPO_IN, fill: "forwards" },
    );
    sai.finished.then(() => setChapeuMostrado(novo)).catch(() => undefined);
  }, [chapeu]);

  useLayoutSeguro(() => {
    const g = chapeuEntraRef.current;
    const pos = chapeuPosRef.current;
    if (!g || !pos) return;
    pos.setAttribute("transform", `translate(200 ${chapeuLugar.current.y})`);
    g.getAnimations().forEach((a) => a.cancel());
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    g.animate(
      [
        { transform: "translate(0px, -90px) rotate(-12deg)", opacity: 0, easing: EXPO_IN },
        { offset: 0.45, transform: "translate(0px, 6px) rotate(3deg)", opacity: 1, easing: EXPO_OUT },
        { offset: 0.7, transform: "translate(0px, -6px) rotate(-2deg)", easing: EXPO_IO },
        { transform: "translate(0px, 0px) rotate(0deg)", opacity: 1 },
      ],
      { duration: 800 },
    );
  }, [chapeuMostrado, montado]);

  /* O chapéu paira sozinho acima da cabeça: sobe, desce e gira de leve, num ritmo próprio, nunca igual */
  useEffect(() => {
    const g = chapeuPairaRef.current;
    if (!g || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let vivo = true;
    let atual: Animation | undefined;
    const R = (a: number, b: number) => a + Math.random() * (b - a);
    const passo = (de: string) => {
      if (!vivo) return;
      const k: Keyframe[] = [{ transform: de === "none" ? "translate(0px, 0px) rotate(0deg)" : de, easing: FLUIDO }];
      for (let i = 0; i < 2; i++) k.push({ transform: `translate(${R(-3, 3)}px, ${R(-9, 1)}px) rotate(${R(-4, 4)}deg)`, easing: FLUIDO });
      atual = g.animate(k, { duration: R(2600, 4200) * RITMO[humorAgora.current].troca, fill: "forwards" });
      atual.finished.then(() => passo(getComputedStyle(g).transform)).catch(() => undefined);
    };
    passo("none");
    return () => { vivo = false; atual?.cancel(); };
  }, [chapeuMostrado, montado]);

  /* Para onde olhar, dado um ponto da tela: o destino do voo ou o mouse. Quanto mais perto, mais ao centro. */
  const olharDoPonto = (): [number, number] => {
    const svg = svgRef.current;
    if (!svg) return [0, 0];
    const r = svg.getBoundingClientRect();
    const ponto = alvo.current ?? mouse.current;
    if (alvo.current === null && mouse.current.t < 0) return [0, 0]; // sem mouse ainda, olha para a frente
    const dx = ponto.x - (r.left + r.width / 2);
    const dy = ponto.y - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, d / 140);
    return [(dx / d) * 16 * k, (dy / d) * 10 * k];
  };

  /* Seguir o mouse: só os olhos acompanham, e o corpo continua as cenas do humor, então dá para estar feliz e seguindo */
  useEffect(() => {
    if (!modoSeguir || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let vivo = true;
    const olharEsq = refs.current.olharEsq ?? null, olharDir = refs.current.olharDir ?? null;
    const suave = (f: Keyframe[]) => f.map((k) => ({ ...k, easing: EXPO_OUT }));
    (async () => {
      let ent = transicao * 0.5;
      while (vivo) {
        const [gx, gy] = olharDoPonto();
        const olhar: Ponto[] = [[0, gx, gy], [1, gx, gy]];
        await Promise.all([
          rodar(olharEsq, suave(olhoFrames(olhar, "esq")), 180, ent),
          rodar(olharDir, suave(olhoFrames(olhar, "dir")), 180, ent),
        ]);
        ent = 0;
      }
    })();
    return () => { vivo = false; };
  }, [modoSeguir, transicao]);

  /* Piscar: em média a cada 3 segundos, com intervalo sorteado, e às vezes duas piscadas seguidas */
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t: number | undefined;
    const piscarAgora = () => {
      const es = refs.current.piscarEsq, di = refs.current.piscarDir;
      if (dormindo.current || !es || !di || es.getAnimations().length || di.getAnimations().length) return;
      const fecha = "translateY(120px)", abre = "translateY(0px)";
      const dupla = Math.random() < 0.15;
      const k: Keyframe[] = dupla
        ? [{ transform: abre, easing: EXPO_IN }, { offset: 0.2, transform: fecha, easing: EXPO_OUT }, { offset: 0.45, transform: abre, easing: EXPO_IN },
           { offset: 0.7, transform: fecha, easing: EXPO_OUT }, { transform: abre }]
        : [{ transform: abre, easing: EXPO_IN }, { offset: 0.42, transform: fecha, easing: EXPO_OUT }, { transform: abre }];
      const d = ((dupla ? 520 : 240) + Math.random() * 80) * RITMO[humorAgora.current].piscada;
      es.animate(k, { duration: d });
      di.animate(k, { duration: d });
    };
    piscarJa.current = piscarAgora;
    const piscar = () => {
      piscarAgora();
      const [min, max] = RITMO[humorAgora.current].piscar;
      t = window.setTimeout(piscar, min + Math.random() * (max - min));
    };
    t = window.setTimeout(piscar, Math.random() * 3000);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const el = (c: Camada) => refs.current[c] ?? null;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      (Object.keys(refs.current) as Camada[]).forEach((c) => el(c)?.getAnimations().forEach((a) => a.cancel()));
      return;
    }
    let vivo = true;
    let timer: number | undefined;
    const agenda: number[] = []; // piscadinhas, sustos e Zs marcados para depois, cancelados se o humor mudar
    const marcar = (ms: number, fn: () => void) => agenda.push(window.setTimeout(fn, ms));
    let ultima = -1;
    let primeira = true;
    const jeito = JEITOS[humor];
    const sortearEnergia = jeito.energia();
    const estado: Estado = {};

    /* Zs: com o Cluvino dormindo, solta um de cada vez, em intervalos sorteados */
    const zs = () => (["zzz0", "zzz1", "zzz2", "zzz3", "zzz4"] as const).map((c) => el(c));
    let coracao = 0;
    let zLigado = false, zTimer: number | undefined, zVez = 0;
    const emitir = () => {
      if (!vivo || !zLigado) return;
      soltarZ(zs()[zVez++ % 5]);
      zTimer = window.setTimeout(emitir, 900 + Math.random() * 900);
    };
    const zLiga = () => { if (zLigado) return; zLigado = true; dormindo.current = true; zTimer = window.setTimeout(emitir, 200 + Math.random() * 500); };
    /* ao mudar de humor ele pisca no meio da troca, como quem muda de expressão */
    if (humorAntes.current !== humor && humor !== "sonolento") marcar(transicao * 0.3, () => piscarJa.current());
    humorAntes.current = humor;
    const zDesliga = () => { zLigado = false; dormindo.current = false; window.clearTimeout(zTimer); apagarZs(zs()); };

    const esperar = (a: number) => {
      const [min, max] = jeito.pausa(a);
      timer = window.setTimeout(proxima, min + Math.random() * (max - min));
    };

    /* Acompanha o mouse: a cada instante olha na direção dele, e quanto mais perto, mais ao centro */
    const seguirMouse = async (faixa: [number, number]) => {
      const fim = performance.now() + faixa[0] + Math.random() * (faixa[1] - faixa[0]);
      let ent = primeira ? transicao : 0;
      primeira = false;
      const suave = (f: Keyframe[]) => f.map((k) => ({ ...k, easing: EXPO_OUT }));
      while (vivo && performance.now() < fim) {
        const svg = svgRef.current;
        if (!svg) break;
        const [gx, gy] = olharDoPonto();
        const olhar: Ponto[] = [[0, gx, gy], [1, gx, gy]];
        const corpo: Corpo[] = [[0, gx * 0.12, 0, gx * 0.3], [1, gx * 0.12, 0, gx * 0.3]];
        await Promise.all([
          rodar(el("balanco"), suave(corpoFrames(corpo)), 200, ent),
          rodar(el("parEsq"), suave(paralaxeFrames(corpo, "esq")), 200, ent),
          rodar(el("parDir"), suave(paralaxeFrames(corpo, "dir")), 200, ent),
          rodar(el("olharEsq"), suave(olhoFrames(olhar, "esq")), 200, ent),
          rodar(el("olharDir"), suave(olhoFrames(olhar, "dir")), 200, ent),
        ]);
        ent = 0;
      }
      if (vivo) esperar(0.5);
    };

    const proxima = () => {
      if (!vivo) return;
      if (alvo.current) { void seguirMouse([1e9, 1e9]); return; } // tem um ponto para olhar, como o destino de um voo
      const lista = CENAS[humor];
      const mexeu = performance.now() - mouse.current.t < 8000; // só segue se o mouse andou há pouco
      const pesos = lista.map((c, k) => ((k === ultima && lista.length > 1) || ("seguir" in c && !mexeu) ? 0 : c.peso ?? 1));
      let sorte = Math.random() * pesos.reduce((x, y) => x + y, 0);
      let i = 0;
      while (i < lista.length - 1 && (sorte -= pesos[i]) > 0) i++;
      ultima = i;

      const a = sortearEnergia();
      const c = lista[i];
      if ("seguir" in c) { void seguirMouse(c.seguir); return; }
      const escrita = !("gerar" in c);
      const cena: Camadas = "gerar" in c ? c.gerar(a, estado) : c;
      const dur = cena.dur * jeito.vel(a);
      const g = 0.6 + 0.4 * menor(a); // o olhar mexe menos que o corpo quando a energia é baixa
      const ent = primeira ? transicao : 0;
      primeira = false;

      /* pulos já vêm prontos para a energia, o resto é multiplicado por ela */
      const corpo = typeof cena.corpo === "function"
        ? cena.corpo(a)
        : (cena.corpo && escrita ? variar(cena.corpo) : cena.corpo)?.map(([o, x, y, r]): Corpo => [o, x * a, y * a, r * a]) ?? null;
      const olhar = (cena.olhar && escrita ? variar(cena.olhar) : cena.olhar)?.map(([o, x, y]): Ponto => [o, x * g, y * g]) ?? null;
      const palp = cena.palpebras ?? null;
      const salto = resolve(cena.salto, a) ?? null;
      const lift = resolve(cena.lift, a) ?? null;

      /* tudo marcado pelo relógio, contando a entrada que alonga o começo da primeira cena */
      cena.piscadinha?.forEach((p) => {
        const lado = p.lado === "sorte" ? (Math.random() < 0.5 ? "esq" : "dir") : p.lado;
        const outro = lado === "esq" ? "dir" : "esq";
        const cap = (l: string) => (l === "esq" ? "Esq" : "Dir");
        marcar(ent + p.em * dur, () => piscadinha(
          el(`piscar${cap(lado)}` as Camada), el(`baixo${cap(lado)}` as Camada),
          el(`piscar${cap(outro)}` as Camada), el(`baixo${cap(outro)}` as Camada),
          el("lift"), lado === "esq" ? -1 : 1, p.segura));
      });
      cena.piscar?.forEach((m) => marcar(ent + m * dur, () => piscarJa.current()));
      cena.coracoes?.forEach((m) => marcar(ent + m * dur, () => soltarCoracao(el((["cor0", "cor1", "cor2"] as const)[coracao++ % 3]))));
      if (cena.zzzDesliga !== undefined) marcar(ent + cena.zzzDesliga * dur, zDesliga);
      if (cena.zzzLiga !== undefined) marcar(ent + cena.zzzLiga * dur, zLiga);

      Promise.all([
        rodar(el("salto"), salto, dur, ent),
        rodar(el("lift"), lift, dur, ent),
        rodar(el("balanco"), corpo ? corpoFrames(corpo) : null, dur, ent),
        rodar(el("parEsq"), corpo ? paralaxeFrames(corpo, "esq", dur) : null, dur, ent),
        rodar(el("parDir"), corpo ? paralaxeFrames(corpo, "dir", dur) : null, dur, ent),
        modoSeguir ? null : rodar(el("olharEsq"), olhar ? olhoFrames(olhar, "esq", dur) : null, dur, ent),
        modoSeguir ? null : rodar(el("olharDir"), olhar ? olhoFrames(olhar, "dir", dur) : null, dur, ent),
        rodar(el("chapeuSegue"), seguirChapeu(salto, corpo, dur), dur, ent),
        rodar(el("palpEsq"), palp ? palpCima(palp) : null, dur, ent),
        rodar(el("palpDir"), palp ? palpCima(palp) : null, dur, ent),
        rodar(el("palpBaixoEsq"), palp ? palpBaixo(palp) : null, dur, ent),
        rodar(el("palpBaixoDir"), palp ? palpBaixo(palp) : null, dur, ent),
      ]).then(() => {
        if (!vivo) return;
        esperar(a);
      });
    };
    proxima();
    return () => { vivo = false; window.clearTimeout(timer); agenda.forEach((t) => window.clearTimeout(t)); zDesliga(); };
  }, [humor, transicao, comAlvo, modoSeguir]);

  /* a posição dos olhos é colocada pelo morph, para poder deslizar quando a forma muda */
  const olho = (lado: "esq" | "dir") => {
    const mid = `m${uid}${lado}`;
    return (
      <g ref={lado === "esq" ? olhoEsqRef : olhoDirRef}>
        <mask id={mid} maskUnits="userSpaceOnUse" x={-45} y={-45} width={90} height={90}>
          <rect x={-45} y={-45} width={90} height={90} fill="#fff" />
          <g className={`lid-${lado}`}>
            <g ref={ref(lado === "esq" ? "palpEsq" : "palpDir")}>
              <g ref={ref(lado === "esq" ? "piscarEsq" : "piscarDir")}>
                <rect x={-60} y={-200} width={120} height={200} fill="#000" />
              </g>
            </g>
          </g>
          <g className="lid-baixo">
            <g ref={ref(lado === "esq" ? "palpBaixoEsq" : "palpBaixoDir")}>
              <g ref={ref(lado === "esq" ? "baixoEsq" : "baixoDir")}>
                <circle r={30} fill="#000" />
                <rect x={-60} y={-23} width={120} height={140} fill="#000" />
              </g>
            </g>
          </g>
        </mask>
        <g ref={ref(lado === "esq" ? "parEsq" : "parDir")}>
          <g ref={ref(lado === "esq" ? "olharEsq" : "olharDir")}>
            <g className={`olho olho-${lado}`}>
              <rect x={-19} y={-32} width={38} height={64} rx={19} fill={corOlho} mask={`url(#${mid})`} />
            </g>
          </g>
        </g>
      </g>
    );
  };

  return (
    <svg
      ref={svgRef}
      className={`cluvino ${className ?? ""}`}
      data-humor={humor}
      viewBox="50 40 300 320"
      width={tamanho}
      height={(tamanho * 320) / 300}
      role="img"
      aria-label="Cluvino"
      style={{ ["--t" as string]: `${transicao}ms`}}
    >
      <g className="flutua" ref={flutuaRef}>
      <g transform={`translate(${zx - 40} ${zy - 26}) scale(1.45)`} fill={fill} aria-hidden="true">
        {(["cor0", "cor1", "cor2"] as const).map((c) => (
          <path key={c} ref={ref(c)} className="coracao" d="M -3.5 9 C -14.4 1.6 -20.8 -4.8 -20.8 -12.8 C -20.8 -19.2 -16.0 -24.0 -10.4 -24.0 C -5.6 -24.0 -1.9 -20.8 0.0 -16.8 C 1.9 -20.8 5.6 -24.0 10.4 -24.0 C 16.0 -24.0 20.8 -19.2 20.8 -12.8 C 20.8 -4.8 14.4 1.6 3.5 9 Q 0 11.6 -3.5 9 Z" />
        ))}
      </g>
      <g transform={`translate(${zx} ${zy})`} fill={fill} aria-hidden="true">
        {(["zzz0", "zzz1", "zzz2", "zzz3", "zzz4"] as const).map((c) => <path key={c} ref={ref(c)} className="zzz" d="M -7 -10 H 7 Q 10 -10 10 -7.5 Q 10 -5.5 8.5 -4.3 L -2.5 6 H 7.5 Q 10 6 10 8 Q 10 10 7.5 10 H -7 Q -10 10 -10 7.5 Q -10 5.5 -8.5 4.3 L 2.5 -6 H -7.5 Q -10 -6 -10 -8 Q -10 -10 -7 -10 Z" />)}
      </g>
      <g className="corpo-pose" ref={ref("pose")}>
        <g className="salto" ref={ref("salto")}>
          <g className="balanco" ref={ref("balanco")}>
            <g fill={fill}>
              {cauda && <path d={cauda} />}
              <path ref={corpoRef} />
            </g>
            <g className="olhos-pose">
              <g ref={ref("lift")}>
                {olho("esq")}
                {olho("dir")}
              </g>
            </g>
            {chapeuDef && montado && (
              <g ref={chapeuPosRef} aria-hidden="true">
                <g ref={chapeuEntraRef}>
                  <g ref={chapeuPairaRef}>
                  <g ref={ref("chapeuSegue")}>
                    <g ref={ref("chapeuCai")}>
                      <g transform={`scale(${fatorChapeu(chapeuDef)}) rotate(${chapeuDef.inclina ?? 0})`}>
                        {chapeuDef.pecas.map((pc, i) => <path key={i} d={pecaParaPath(pc)} fill={corDoTom[pc.tom ?? "cor"]} />)}
                      </g>
                    </g>
                  </g>
                  </g>
                </g>
              </g>
            )}
          </g>
        </g>
      </g>
      </g>
    </svg>
  );
}

/* ---------- Controle do humor ---------- */

/** const [humor, tocar] = useHumor("normal");
 *  tocar("pulando", 4000, "normal"); // pula por 4s e volta ao normal
 *  humores: normal, feliz, pulando, agradecido, chamando, atento, digitando, pensativo, confuso, cumplice, surpreso, triste, sonolento
 *  tocar("triste");                   // fica triste até você trocar */
export function useHumor(inicial: Humor = "normal") {
  const [humor, setHumor] = useState<Humor>(inicial);
  const timer = useRef<number | undefined>(undefined);

  const tocar = useCallback((novo: Humor, duracaoMs?: number, depois: Humor = "normal") => {
    window.clearTimeout(timer.current);
    setHumor(novo);
    if (duracaoMs) timer.current = window.setTimeout(() => setHumor(depois), duracaoMs);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [humor, tocar] as const;
}
