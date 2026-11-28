/* Nomes que aparecem para as pessoas, no configurador e na documentação */
import type { Humor } from "@cluvino/nucleo/dados";

export const NOME_HUMOR: Record<Humor, string> = {
  normal: "Normal", feliz: "Feliz", pulando: "Pulando", agradecido: "Agradecido", chamando: "Chamando",
  atento: "Atento", digitando: "Digitando", pensativo: "Pensativo", confuso: "Confuso", cumplice: "Cúmplice",
  surpreso: "Surpreso", triste: "Triste", sonolento: "Sonolento",
};

export const NOME_FORMA: Record<string, string> = {
  balao: "Balão", nuvem: "Nuvem", hexagono: "Hexágono", bolha: "Bolha", pilula: "Pílula", triangulo: "Triângulo",
};

export const NOME_CHAPEU: Record<string, string> = {
  coroa: "Coroa", capelo: "Capelo", bone: "Boné", cartola: "Cartola", gorro: "Gorro", festa: "Festa",
};

export const NOME_EVENTO: Record<string, string> = {
  compra: "Compra concluída",
  carrinho: "Adicionou ao carrinho",
  cupom: "Cupom aplicado",
  erro: "Erro ou pagamento recusado",
  semResultado: "Busca sem resultado",
  duvida: "Dúvida",
  novidade: "Novidade",
  chamar: "Chamar o visitante",
  ouvindo: "Visitante digitando no chat",
  respondendo: "Chat montando a resposta",
  respondeu: "Chat respondeu",
};
