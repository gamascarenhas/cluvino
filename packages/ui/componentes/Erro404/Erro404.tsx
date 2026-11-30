import type { AnchorHTMLAttributes, ComponentType } from "react";
import { APLICACOES, type Aplicacao } from "../../logo/desenho";
import { Personagem } from "../../logo/Personagem";

type PropsAncora = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export interface PropsErro404 {
  aplicacao: Aplicacao;
  /** para onde o botão leva e o que ele diz */
  voltar: { href: string; rotulo: string };
  texto?: string;
  /** componente de link do roteador, como o Link do app; sem ele, um <a> comum */
  link?: ComponentType<PropsAncora>;
}

export const TEXTO_404 = "Este endereço não existe ou mudou de lugar. Volte ao início e siga de lá.";

/** "404" com o personagem da aplicação andando em volta, uma frase e um botão de volta. */
export function Erro404({ aplicacao, voltar, texto = TEXTO_404, link: Ancora = (p: PropsAncora) => <a {...p} /> }: PropsErro404) {
  const { forma, cor } = APLICACOES[aplicacao];
  return (
    <section className={`cv-erro404 cv-cor-${cor}`}>
      <div className="cv-erro404-palco" aria-hidden="true">
        <span className="cv-erro404-numero">404</span>
        <span className="cv-erro404-andarilho"><Personagem forma={forma} tamanho={56} /></span>
      </div>
      <h1 className="cv-erro404-titulo">Página não encontrada</h1>
      <p className="cv-erro404-texto">{texto}</p>
      <Ancora className="cv-botao" href={voltar.href}>{voltar.rotulo}</Ancora>
    </section>
  );
}
