/* =====================================================================
   O Cluvino no site: mora num canto, reage aos eventos do site, cochila quando
   o visitante para, passeia voando de vez em quando e abre o chat no clique.
   Lê tudo de uma ConfigSite, que pode mudar a qualquer momento.
   ===================================================================== */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Cluvino, normalizarHumor, type Humor } from "@cluvino/nucleo";
import { TAMANHOS, mesclar, reacoes, type ConfigParcial, type ConfigSite } from "@cluvino/config";
import { caminhoVoo, type Ponto } from "./voo";

export interface Controle {
  /** dispara um evento configurado, como "compra" */
  evento(nome: string): void;
  /** troca de humor; com duração em ms, volta sozinho ao padrão */
  humor(h: Humor, duracao?: number): void;
  /** dá uma volta voando pela página e volta para o canto */
  passear(): Promise<void>;
  /** volta voando para o canto */
  voltar(): Promise<void>;
  /** muda qualquer parte da configuração na hora */
  configurar(mudanca: ConfigParcial): void;
}

export interface PropsWidget {
  config: ConfigSite;
  /** dentro de um elemento em vez da tela toda, como na prévia do configurador */
  container?: HTMLElement;
  /** força o jeito de celular ou de computador, para a prévia */
  dispositivo?: "celular" | "computador";
  aoClicar: () => void;
}

const R = (a: number, b: number) => a + Math.random() * (b - a);

export const Widget = forwardRef<Controle, PropsWidget>(function Widget({ config, container, dispositivo, aoClicar }, refCtl) {
  const [cfg, setCfg] = useState(config);
  useEffect(() => setCfg(config), [config]);
  const { personagem: p, comportamento: c, posicao } = cfg;

  const padrao = c.humor;
  const [humor, setHumor] = useState<Humor>(padrao);
  const [olharPara, setOlharPara] = useState<Ponto | null>(null);

  /* área onde ele vive: a parte visível da tela, ou o container */
  const medir = () => container
    ? { w: container.clientWidth, h: container.clientHeight }
    : { w: window.visualViewport?.width ?? window.innerWidth, h: window.visualViewport?.height ?? window.innerHeight };
  const [area, setArea] = useState(medir);
  useEffect(() => {
    const mudou = () => setArea(medir());
    if (container) {
      const ro = new ResizeObserver(mudou);
      ro.observe(container);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", mudou);
    window.visualViewport?.addEventListener("resize", mudou);
    return () => { window.removeEventListener("resize", mudou); window.visualViewport?.removeEventListener("resize", mudou); };
  }, [container]);

  const celular = dispositivo ? dispositivo === "celular" : area.w < 640;
  const largura = Math.round(TAMANHOS[posicao.tamanho] * (celular ? 0.75 : 1));
  /* com chapéu, a área de toque cresce para cima e inclui o chapéu */
  const altura = Math.round((largura * 320) / 300) + (p.chapeu ? Math.round(largura * 0.55) : 0);
  const margem = celular ? Math.round(posicao.distancia / 2) : posicao.distancia;
  const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const caixa = useRef<HTMLDivElement>(null);
  const pos = useRef<Ponto | null>(null);
  const voando = useRef<Animation | null>(null);
  const fora = useRef(false);
  const timerHumor = useRef<number | undefined>(undefined);
  const humorAtual = useRef(humor);
  humorAtual.current = humor;

  const canto = (): Ponto => ({
    x: posicao.lado === "esquerda" ? margem : area.w - largura - margem,
    y: area.h - altura - margem,
  });

  /* humor com volta automática */
  const trocarHumor = (h: Humor, duracao?: number, depois?: Humor, depoisPor?: number) => {
    window.clearTimeout(timerHumor.current);
    setHumor(normalizarHumor(h));
    if (!duracao) return;
    timerHumor.current = window.setTimeout(() => {
      setHumor(depois ?? padrao);
      if (depois && depoisPor) timerHumor.current = window.setTimeout(() => setHumor(padrao), depoisPor);
    }, duracao);
  };
  /* quando o humor padrão muda na configuração, ele passa a usar o novo; na montagem não mexe,
     para não apagar um evento que chegou antes de ele aparecer */
  const padraoAntes = useRef(padrao);
  useEffect(() => {
    if (padraoAntes.current === padrao) return;
    padraoAntes.current = padrao;
    setHumor(padrao);
  }, [padrao]);

  /* fica no canto: na primeira vez e sempre que o tamanho dele ou da área mudar */
  useEffect(() => {
    const el = caixa.current;
    if (!el || fora.current) return;
    voando.current?.cancel();
    pos.current = canto();
    el.style.transform = `translate(${pos.current.x}px, ${pos.current.y}px)`;
  }, [area.w, area.h, largura, altura, posicao.lado, margem]);

  const irPara = (x: number, y: number) => new Promise<void>((pronto) => {
    const el = caixa.current;
    if (!el || !pos.current) return pronto();
    const alvo = { x: Math.max(4, Math.min(area.w - largura - 4, x)), y: Math.max(4, Math.min(area.h - altura - 4, y)) };
    const m = new DOMMatrix(getComputedStyle(el).transform);
    voando.current?.cancel();
    if (reduzido) {
      el.style.transform = `translate(${alvo.x}px, ${alvo.y}px)`;
      pos.current = alvo;
      return pronto();
    }
    const { k, total, dir } = caminhoVoo({ x: m.e, y: m.f }, alvo);
    /* olha para onde vai, um pouco à frente do destino */
    const r = (container ?? document.documentElement).getBoundingClientRect();
    const base = container ? { x: r.left, y: r.top } : { x: 0, y: 0 };
    setOlharPara({ x: base.x + alvo.x + largura / 2 + dir * 240, y: base.y + alvo.y + altura / 2 });
    const a = el.animate(k, { duration: total, fill: "forwards" });
    voando.current = a;
    a.finished.then(() => {
      el.style.transform = `translate(${alvo.x}px, ${alvo.y}px)`;
      a.cancel();
      pos.current = alvo;
      setOlharPara(null);
      pronto();
    }).catch(() => pronto());
  });

  const voltar = async () => {
    const k = canto();
    await irPara(k.x, k.y);
    fora.current = false;
  };

  const passear = async () => {
    if (reduzido) return;
    fora.current = true;
    const paradas = Math.random() < 0.4 ? 2 : 1;
    for (let i = 0; i < paradas; i++) {
      await irPara(R(margem, area.w - largura - margem), R(area.h * 0.15, area.h - altura - margem));
      await new Promise((r) => setTimeout(r, R(2500, 6000)));
      if (!fora.current) return;
    }
    await voltar();
  };

  /* passeios automáticos, com intervalo sorteado */
  useEffect(() => {
    if (!c.passear || reduzido || (celular && !c.passearNoCelular)) return;
    const [min, max] = celular ? [40000, 80000] : [20000, 45000];
    let t: number;
    const agenda = () => {
      t = window.setTimeout(async () => {
        if (!fora.current && humorAtual.current !== "sonolento") await passear();
        agenda();
      }, R(min, max));
    };
    agenda();
    return () => window.clearTimeout(t);
  }, [c.passear, c.passearNoCelular, celular, area.w, area.h]);

  /* cochila quando o visitante fica parado e acorda assustado quando ele volta */
  useEffect(() => {
    const ms = c.cochilarApos * 1000;
    if (!ms) return;
    let t: number;
    let dormiu = false;
    const reinicia = () => {
      window.clearTimeout(t);
      if (dormiu) { dormiu = false; trocarHumor("surpreso", 1400); }
      t = window.setTimeout(() => { if (!fora.current) { dormiu = true; trocarHumor("sonolento"); } }, ms);
    };
    const tipos = ["pointermove", "keydown", "scroll", "touchstart"];
    tipos.forEach((e) => window.addEventListener(e, reinicia, { passive: true }));
    reinicia();
    return () => { window.clearTimeout(t); tipos.forEach((e) => window.removeEventListener(e, reinicia)); };
  }, [c.cochilarApos, padrao]);

  const evento = (nome: string) => {
    const r = reacoes(cfg)[nome];
    if (r) trocarHumor(r.humor, r.duracao, r.depois, r.depoisPor);
  };

  useImperativeHandle(refCtl, () => ({
    evento,
    humor: (h, d) => trocarHumor(h, d),
    passear,
    voltar,
    configurar: (m) => setCfg((v) => mesclar(v, m)),
  }));

  const clicar = () => {
    if (fora.current) void voltar();
    aoClicar();
  };

  return (
    <div
      ref={caixa}
      className="cluvino-caixa"
      style={{ width: largura, height: altura }}
      role="button"
      tabIndex={0}
      aria-label="Abrir conversa"
      onClick={clicar}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); clicar(); } }}
    >
      <Cluvino
        forma={p.forma} cor={p.cor} humor={humor} tamanho={largura} olharPara={olharPara}
        seguirMouse={c.seguirMouse} chapeu={p.chapeu}
        corChapeu={p.corChapeu ?? undefined} corDetalheChapeu={p.corDetalheChapeu ?? undefined}
      />
    </div>
  );
});
