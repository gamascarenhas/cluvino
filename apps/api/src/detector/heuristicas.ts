/* Heurísticas simples sobre o HTML das páginas: páginas de obrigado, botões de carrinho e compra, formulários de
   busca, mensagens de erro, a presença do dataLayer e a plataforma da loja.
   O HTML é lido como texto, sem executar nada. As expressões têm partes de tamanho limitado ([^>]{0,500}),
   então não travam com página maliciosa (ReDoS). */
import type { Regra } from "@cluvino/config";

export interface Candidato {
  id: string;
  /** frase curta para o cliente, em português */
  texto: string;
  /** a regra que entra na ConfigSite se o cliente aprovar */
  regra: Omit<Regra, "id">;
  /** onde foi achado */
  pagina: string;
}

export interface Achados {
  candidatos: Candidato[];
  plataforma: string | null;
  dataLayer: boolean;
  /** links do mesmo site, para visitar depois */
  links: string[];
  busca: { acao: string; campo: string } | null;
}

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };
/** texto visível de um pedaço de HTML: sem tags, sem entidades, espaços simples, até 60 caracteres */
export const textoVisivel = (html: string) =>
  html.replace(/<[^>]{0,500}>/g, " ").replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (_, e: string) => ENTIDADES[e]).replace(/\s+/g, " ").trim().slice(0, 60);
/** minúsculas e sem acento, para comparar */
export const simples = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/* Uma expressão fixa por atributo (sem montar expressão com texto). */
const ATRIBUTOS = {
  href: /\bhref\s*=\s*["']([^"']{0,500})["']/i,
  class: /\bclass\s*=\s*["']([^"']{0,500})["']/i,
  type: /\btype\s*=\s*["']([^"']{0,500})["']/i,
  name: /\bname\s*=\s*["']([^"']{0,500})["']/i,
  value: /\bvalue\s*=\s*["']([^"']{0,500})["']/i,
  action: /\baction\s*=\s*["']([^"']{0,500})["']/i,
} as const;
const atributo = (attrs: string, nome: keyof typeof ATRIBUTOS) => ATRIBUTOS[nome].exec(attrs)?.[1] ?? null;

const PAGINA_OBRIGADO = /obrigad|sucesso|pedido-recebido|order-received|confirmac|thank|success/;
const BOTAO_CARRINHO = /adicionar (ao|a) (carrinho|sacola)|colocar no carrinho|add to (cart|bag)|^comprar( agora)?$/;
const BOTAO_CHECKOUT = /finalizar (compra|pedido)|ir para o pagamento|fechar pedido|^checkout$/;
const CLASSE_ERRO = /^(error|erro|alert-danger|woocommerce-error|mensagem-erro|msg-erro|invalid-feedback|form-error)$/;
const CLASSE_SEM_RESULTADO = /^(no-results?|sem-resultados?|nenhum-resultado|empty-search|search-empty|sem-produtos)$/;

// trechos procurados no HTML (em minúsculas), só para dar nome à plataforma; não validam endereço nenhum
const PLATAFORMAS: [string, string[]][] = [
  ["Shopify", ["cdn.shopify.com", "shopify.theme"]],
  ["Nuvemshop", ["nuvemshop", "tiendanube", "d26lpennugtm8s.cloudfront.net"]],
  ["WooCommerce", ["woocommerce", "wc-block"]],
  ["VTEX", ["vtexcommerce", "vtexassets", "vteximg"]],
  ["Wix", ["static.wixstatic.com", "wix.com"]],
  ["WordPress", ["wp-content", "wp-includes"]],
];

export function analisar(html: string, url: string): Achados {
  const pagina = new URL(url);
  const candidatos: Candidato[] = [];
  const add = (texto: string, regra: Omit<Regra, "id">) => candidatos.push({ id: "", texto, regra, pagina: pagina.pathname });
  const links: string[] = [];

  // links: páginas de obrigado e links do mesmo site
  for (const m of html.matchAll(/<a\b([^>]{0,500})>([\s\S]{0,300}?)<\/a>/gi)) {
    const href = atributo(m[1], "href");
    if (!href || /^(javascript|mailto|tel|data):/i.test(href)) continue;
    let alvo: URL;
    try { alvo = new URL(href, pagina); } catch { continue; }
    if (alvo.host !== pagina.host) continue;
    links.push(alvo.origin + alvo.pathname + alvo.search);
    const caminho = alvo.pathname;
    if (PAGINA_OBRIGADO.test(simples(caminho)) && caminho.length <= 200) {
      add(`Encontrei sua página de obrigado (${caminho}). Ligar à comemoração de compra?`, { gatilho: { tipo: "endereco", modo: "contem", valor: caminho }, evento: "compra", limite: "pagina" });
    }
  }
  // a própria página é de obrigado
  if (PAGINA_OBRIGADO.test(simples(pagina.pathname))) {
    add(`Esta parece ser sua página de obrigado (${pagina.pathname}). Ligar à comemoração de compra?`, { gatilho: { tipo: "endereco", modo: "contem", valor: pagina.pathname }, evento: "compra", limite: "pagina" });
  }

  // botões: carrinho e finalizar
  const botoes: string[] = [];
  for (const m of html.matchAll(/<(button)\b[^>]{0,500}>([\s\S]{0,300}?)<\/button>/gi)) botoes.push(textoVisivel(m[2]));
  for (const m of html.matchAll(/<a\b([^>]{0,500})>([\s\S]{0,300}?)<\/a>/gi)) if (/btn|button|botao/i.test(atributo(m[1], "class") ?? "")) botoes.push(textoVisivel(m[2]));
  for (const m of html.matchAll(/<input\b([^>]{0,500})>/gi)) if (/^(submit|button)$/i.test(atributo(m[1], "type") ?? "")) botoes.push(textoVisivel(atributo(m[1], "value") ?? ""));
  for (const t of botoes) {
    const s = simples(t);
    if (!t) continue;
    if (BOTAO_CARRINHO.test(s)) add(`Achei o botão "${t}". Ligar à reação de carrinho?`, { gatilho: { tipo: "clique", texto: t, seletor: null }, evento: "carrinho", limite: "sempre" });
    else if (BOTAO_CHECKOUT.test(s)) add(`Achei o botão "${t}". Ligar à reação de novidade quando o pagamento começar?`, { gatilho: { tipo: "clique", texto: t, seletor: null }, evento: "novidade", limite: "pagina" });
  }

  // classes de mensagem de erro e de busca sem resultado
  for (const m of html.matchAll(/\bclass\s*=\s*["']([^"']{1,300})["']/gi)) {
    for (const classe of m[1].split(/\s+/)) {
      const c = classe.toLowerCase();
      if (!/^[a-z0-9_-]{1,60}$/.test(c)) continue;
      if (CLASSE_ERRO.test(c)) add(`Achei mensagens de erro (.${c}). O Cluvino fica triste quando uma aparecer?`, { gatilho: { tipo: "aparece", seletor: `.${c}` }, evento: "erro", limite: "sempre" });
      if (CLASSE_SEM_RESULTADO.test(c)) add(`Achei o aviso de busca sem resultado (.${c}). O Cluvino fica confuso quando ele aparecer?`, { gatilho: { tipo: "aparece", seletor: `.${c}` }, evento: "semResultado", limite: "sempre" });
    }
  }

  // formulário de busca
  let busca: Achados["busca"] = null;
  const form = /<form\b([^>]{0,500})>([\s\S]{0,3000}?)<\/form>/gi;
  for (const m of html.matchAll(form)) {
    const campo = /<input\b([^>]{0,500})>/gi;
    for (const c of m[2].matchAll(campo)) {
      const tipo = atributo(c[1], "type"), nome = atributo(c[1], "name");
      if (nome && /^[\w-]{1,30}$/.test(nome) && (tipo === "search" || /^(q|s|search|busca|query|termo)$/i.test(nome))) {
        try { busca = { acao: new URL(atributo(m[1], "action") || pagina.pathname, pagina).href, campo: nome }; } catch { /* segue */ }
      }
    }
  }

  const minusculo = html.toLowerCase();
  const plataforma = PLATAFORMAS.find(([, trechos]) => trechos.some((t) => minusculo.includes(t)))?.[0] ?? null;
  const dataLayer = /\bdataLayer\b|googletagmanager\.com\/gtm\.js|gtag\/js/.test(html);
  return { candidatos, plataforma, dataLayer, links, busca };
}
