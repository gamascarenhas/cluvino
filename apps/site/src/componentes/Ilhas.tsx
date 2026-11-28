/* Ilhas React do site: o Cluvino grande do topo, a demonstração e a vitrine de formas e chapéus. */
import { useEffect, useRef, useState } from "react";
import { Cluvino, listarChapeus, listarFormas, type Humor } from "@cluvino/nucleo";
import { EVENTOS_PADRAO, NOME_CHAPEU, NOME_FORMA } from "@cluvino/config";

export function CluvinoGrande() {
  return <Cluvino forma="balao" cor="coral" humor="feliz" seguirMouse tamanho={220} />;
}

const DEMO: [string, string, string][] = [
  ["compra", "Compra", "Comprou! Ele comemora e agradece."],
  ["erro", "Erro", "O pagamento falhou. Ele fica triste junto."],
  ["cupom", "Cupom", "Cupom aplicado. Ele faz cara de cúmplice."],
  ["semResultado", "Busca sem resultado", "A busca não achou nada. Ele fica confuso."],
];

/** O visitante toca num evento e vê o Cluvino reagir, com as mesmas reações padrão do widget. */
export function Demonstracao() {
  const [humor, setHumor] = useState<Humor>("normal");
  const [legenda, setLegenda] = useState("Toque num evento e veja a reação.");
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const tocar = (evento: string, texto: string) => {
    timers.current.forEach(clearTimeout);
    const r = EVENTOS_PADRAO[evento];
    setHumor(r.humor);
    setLegenda(texto);
    if (r.duracao) timers.current = [window.setTimeout(() => {
      setHumor(r.depois ?? "normal");
      if (r.depois) timers.current.push(window.setTimeout(() => setHumor("normal"), r.depoisPor ?? 3000));
    }, r.duracao)];
    // o Cluvino do canto reage junto
    (window as unknown as { cluvino?: (...a: string[]) => void }).cluvino?.("evento", evento);
  };
  return (
    <div className="demo">
      <div className="demo-palco"><Cluvino forma="bolha" cor="azul" chapeu="coroa" humor={humor} tamanho={150} /></div>
      <div className="cv-fileira" role="group" aria-label="Eventos da loja">
        {DEMO.map(([ev, nome, texto]) => <button key={ev} type="button" className="cv-chip" onClick={() => tocar(ev, texto)}>{nome}</button>)}
      </div>
      <p className="demo-legenda" aria-live="polite">{legenda}</p>
    </div>
  );
}

export function Vitrine({ tipo }: { tipo: "formas" | "chapeus" }) {
  const itens = tipo === "formas" ? listarFormas() : listarChapeus();
  const cores = ["coral", "azul", "verde", "roxo", "amarelo", "rosa"];
  return (
    <div className="grade">
      {itens.map((nome, i) => (
        <figure key={nome}>
          {tipo === "formas"
            ? <Cluvino forma={nome} cor={cores[i % cores.length]} tamanho={72} />
            : <Cluvino forma="balao" cor="coral" chapeu={nome} tamanho={64} />}
          <figcaption>{(tipo === "formas" ? NOME_FORMA : NOME_CHAPEU)[nome] ?? nome}</figcaption>
        </figure>
      ))}
    </div>
  );
}
