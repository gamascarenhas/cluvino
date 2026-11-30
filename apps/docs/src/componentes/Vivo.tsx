/* O Cluvino animado de verdade ao lado do texto da documentação.
   POR QUE nuvem verde por padrão: é o personagem da docs, o mesmo do logo. */
import { useEffect, useState, type ReactElement } from "react";
import { Cluvino, HUMORES, listarChapeus, listarCores, listarFormas, type Humor } from "@cluvino/nucleo";
import { NOME_CHAPEU, NOME_FORMA, NOME_HUMOR } from "@cluvino/config";

type Tipo = "formas" | "cores" | "chapeus" | "humores" | "um";
const FORMA = "nuvem", COR = "verde";

/** Um Cluvino sozinho ocupa a largura toda, num palco com legenda, para não sobrar espaço vazio. */
const Palco = ({ children, legenda }: { children: ReactElement; legenda: string }) => (
  <div className="cluvino-ao-lado palco"><figure>{children}<figcaption>{legenda}</figcaption></figure></div>
);

export function Vivo({ tipo = "um", humor = "feliz", forma = FORMA, cor = COR, chapeu = null }: {
  tipo?: Tipo; humor?: Humor; forma?: string; cor?: string; chapeu?: string | null;
}) {
  if (tipo === "um") return <Palco legenda={NOME_HUMOR[humor] ?? humor}><Cluvino forma={forma} cor={cor} chapeu={chapeu} humor={humor} tamanho={120} /></Palco>;
  const itens: [string, ReactElement][] =
    tipo === "formas" ? listarFormas().map((f) => [NOME_FORMA[f] ?? f, <Cluvino forma={f} cor={cor} tamanho={64} />])
    : tipo === "cores" ? Object.keys(listarCores()).map((c) => [c, <Cluvino forma={forma} cor={c} tamanho={56} />])
    : tipo === "chapeus" ? listarChapeus().map((h) => [NOME_CHAPEU[h] ?? h, <Cluvino forma={forma} cor={cor} chapeu={h} tamanho={56} />])
    : HUMORES.map((h) => [NOME_HUMOR[h] ?? h, <Cluvino forma={forma} cor={cor} humor={h} tamanho={64} />]);
  return (
    <div className="cluvino-ao-lado">
      {itens.map(([nome, el]) => <figure key={nome}>{el}<figcaption>{nome}</figcaption></figure>)}
    </div>
  );
}

/** Um Cluvino que troca de humor sozinho, para mostrar o cochilo e as reações. `legendas` troca o nome do humor
    por uma frase, na mesma ordem. */
export function Ciclo({ humores, legendas }: { humores: Humor[]; legendas?: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % humores.length), 2500); return () => clearInterval(t); }, [humores.length]);
  return (
    <Palco legenda={legendas?.[i] ?? NOME_HUMOR[humores[i]] ?? humores[i]}>
      <Cluvino forma={FORMA} cor={COR} humor={humores[i]} tamanho={120} />
    </Palco>
  );
}
