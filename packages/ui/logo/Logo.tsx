import type { AnchorHTMLAttributes, ComponentType, CSSProperties } from "react";
import { APLICACOES, type Aplicacao } from "./desenho";
import { Personagem } from "./Personagem";

type PropsAncora = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export interface PropsLogo {
  aplicacao: Aplicacao;
  /** página inicial da aplicação */
  href?: string;
  /** altura do personagem em px; o nome acompanha */
  tamanho?: number;
  /** componente de link do roteador, como o Link do app; sem ele, um <a> comum */
  link?: ComponentType<PropsAncora>;
}

/** Personagem da aplicação ao lado de "cluvino", que leva para a página inicial. */
export function Logo({ aplicacao, href = "/", tamanho = 36, link: Ancora = (p: PropsAncora) => <a {...p} /> }: PropsLogo) {
  const { forma, cor, produto } = APLICACOES[aplicacao];
  const nome = produto ? `cluvino ${produto}` : "cluvino";
  return (
    <Ancora className={`cv-logo cv-cor-${cor}`} href={href} aria-label={`${nome}, página inicial`} data-aplicacao={aplicacao}
      style={{ "--cv-logo": `${tamanho}px` } as CSSProperties}>
      <Personagem forma={forma} tamanho={tamanho} />
      <span className="cv-logo-nome" aria-hidden="true">cluvino{produto && <span className="cv-logo-produto"> {produto}</span>}</span>
    </Ancora>
  );
}
