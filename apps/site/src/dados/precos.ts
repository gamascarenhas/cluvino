/* Planos de exemplo da página de Preços. Edite aqui: a página lê só deste arquivo.
   A cobrança ainda não existe (pendência). */
export interface Plano { nome: string; preco: string; periodo: string; destaque?: boolean; itens: string[]; botao: string }

export const PLANOS: Plano[] = [
  { nome: "Grátis", preco: "R$ 0", periodo: "para sempre", itens: ["1 site", "Todas as formas e chapéus", "Detecção pelo dataLayer"], botao: "Começar grátis" },
  { nome: "Loja", preco: "R$ 29", periodo: "por mês", destaque: true, itens: ["Até 3 sites", "Regras de detecção sem código", "Detecção automática com IA", "Sem a marca do Cluvino"], botao: "Criar meu Cluvino" },
  { nome: "Agência", preco: "R$ 99", periodo: "por mês", itens: ["Até 20 sites", "Tudo do plano Loja", "Suporte por e-mail"], botao: "Falar com a gente" },
];
