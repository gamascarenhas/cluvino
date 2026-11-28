import type { Humor } from "@cluvino/nucleo/dados";

/* O que cada evento do site faz com o Cluvino */
export interface ReacaoEvento {
  humor: Humor;
  /** quanto tempo fica nesse humor, em ms; 0 ou vazio fica até o próximo evento */
  duracao?: number;
  /** para qual humor vai depois; vazio volta ao humor padrão */
  depois?: Humor;
  /** quanto tempo fica no humor de depois, em ms */
  depoisPor?: number;
}

/* Eventos que já vêm prontos. A configuração de cada site só guarda o que mudar daqui. */
export const EVENTOS_PADRAO: Record<string, ReacaoEvento> = {
  compra: { humor: "pulando", duracao: 3500, depois: "agradecido", depoisPor: 4500 },
  carrinho: { humor: "feliz", duracao: 3000 },
  cupom: { humor: "cumplice", duracao: 4500 },
  erro: { humor: "triste", duracao: 3500 },
  semResultado: { humor: "confuso", duracao: 4000 },
  duvida: { humor: "pensativo", duracao: 4000 },
  novidade: { humor: "surpreso", duracao: 2500 },
  chamar: { humor: "chamando", duracao: 4500 },
  ouvindo: { humor: "atento", duracao: 6000 },
  respondendo: { humor: "digitando", duracao: 15000 },
  respondeu: { humor: "feliz", duracao: 1800 },
};
