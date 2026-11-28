/* Opcional: caminho de voo para fazer o Cluvino andar flutuando pela página.
   Veja o exemplo no README. */
/* Voo do Cluvino pela página.
   Antes de sair ele se abaixa e inclina para trás, como quem toma impulso.
   No ar faz um arco, sobe e desce flutuando e se inclina na direção do voo.
   Ao chegar, passa um pouco da inclinação, balança e assenta. Tudo em curva exponencial. */
import { EXPO_IN, EXPO_IO, EXPO_OUT } from "@cluvino/nucleo";

const expo = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? Math.pow(2, 20 * u - 10) / 2 : (2 - Math.pow(2, -20 * u + 10)) / 2);

export interface Ponto { x: number; y: number }

export function caminhoVoo(de: Ponto, para: Ponto) {
  const dx = para.x - de.x, dy = para.y - de.y;
  const dist = Math.hypot(dx, dy);
  const dir = Math.sign(dx) || 1;
  const voo = Math.min(3400, Math.max(1000, dist / 0.24));
  const impulso = 260, assenta = 650;
  const total = impulso + voo + assenta;
  const arco = Math.min(90, dist * 0.2) * (dy > 0 ? 0.6 : 1);
  const ondas = Math.max(1, Math.round(dist / 260));
  const inclina = Math.min(14, 5 + dist / 60);
  const t = (ms: number) => ms / total;
  const pose = (x: number, y: number, r: number) => `translate(${x}px, ${y}px) rotate(${r}deg)`;
  const k: Keyframe[] = [
    { offset: 0, transform: pose(de.x, de.y, 0), easing: EXPO_OUT },
    { offset: t(impulso), transform: pose(de.x - dir * 3, de.y + 6, -dir * 4), easing: EXPO_IN },
  ];
  const n = 56; // bem amostrado, porque no meio do voo exponencial ele anda muito rápido
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const e = expo(u);
    const x = de.x + dx * e;
    const y = de.y + dy * e - arco * Math.sin(Math.PI * e) + 6 * Math.sin(u * ondas * Math.PI * 2) * Math.sin(Math.PI * u);
    const r = dir * inclina * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.15)), 0.7);
    k.push({ offset: t(impulso + voo * u), transform: pose(x, y, r), easing: "linear" });
  }
  k.push({ offset: t(impulso + voo + assenta * 0.3), transform: pose(para.x, para.y + 4, -dir * inclina * 0.35), easing: EXPO_IO });
  k.push({ offset: t(impulso + voo + assenta * 0.65), transform: pose(para.x, para.y - 1, dir * inclina * 0.12), easing: EXPO_IO });
  k.push({ offset: 1, transform: pose(para.x, para.y, 0) });
  return { k, total, dir };
}
