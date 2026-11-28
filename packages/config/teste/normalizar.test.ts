/* normalizar(): a única porta de entrada da configuração (seções 10, 14 e S4). */
import { describe, expect, it } from "vitest";
import { compactar, corValida, linkValido, mesclar, MAX_REGRAS, normalizar, PADRAO, seletorValido } from "../src";

describe("normalizar", () => {
  it("aceita configuração vazia e completa os padrões", () => {
    for (const e of [undefined, null, {}, [], "texto", 42, true]) expect(normalizar(e)).toEqual(PADRAO);
  });

  it("descarta cor que injeta CSS e link javascript:", () => {
    const c = normalizar({ personagem: { cor: "red;}</style><script>alert(1)</script>" }, clique: { acao: "link", link: "javascript:alert(1)" } });
    expect(c.personagem.cor).toBe(PADRAO.personagem.cor);
    expect(c.clique).toEqual({ acao: "evento", link: null });
    expect(corValida("url(https://mal.exemplo/x.png)")).toBeNull();
    expect(corValida("#ff00ff")).toBe("#ff00ff");
    expect(corValida("rgb(10, 20, 30)")).toBe("rgb(10, 20, 30)");
  });

  it("aceita só links https", () => {
    expect(linkValido("https://loja.com.br/contato")).toBe("https://loja.com.br/contato");
    for (const l of ["http://loja.com.br", "javascript:alert(1)", "data:text/html,oi", "//loja.com", "ftp://x"]) expect(linkValido(l)).toBeNull();
  });

  it("descarta forma, chapéu e humor desconhecidos", () => {
    const c = normalizar({ personagem: { forma: "<svg>", chapeu: "capacete-ninja" }, comportamento: { humor: "furioso" } });
    expect(c.personagem.forma).toBe(PADRAO.personagem.forma);
    expect(c.personagem.chapeu).toBeNull();
    expect(c.comportamento.humor).toBe("normal");
  });

  it("limita números", () => {
    const c = normalizar({ comportamento: { cochilarApos: 1e9 }, posicao: { distancia: -10 } });
    expect(c.comportamento.cochilarApos).toBe(3600);
    expect(c.posicao.distancia).toBe(0);
    expect(normalizar({ comportamento: { cochilarApos: Number.NaN } }).comportamento.cochilarApos).toBe(60);
  });

  it("aceita os nomes antigos paquera e estranhamento", () => {
    expect(normalizar({ comportamento: { humor: "paquera" } }).comportamento.humor).toBe("cumplice");
    expect(normalizar({ comportamento: { humor: "estranhamento" } }).comportamento.humor).toBe("confuso");
    expect(normalizar({ eventos: { compra: { humor: "estranhamento" } } }).eventos.compra.humor).toBe("confuso");
  });

  it("descarta __proto__, constructor e prototype em qualquer nível", () => {
    const entrada = JSON.parse(`{
      "__proto__": { "poluido": 1 },
      "personagem": { "__proto__": { "poluido": 1 }, "cor": "constructor" },
      "eventos": { "__proto__": { "humor": "feliz" }, "constructor": { "humor": "feliz" }, "prototype": { "humor": "feliz" } },
      "deteccao": { "__proto__": { "poluido": 1 }, "mapa": { "__proto__": "compra", "constructor": "compra" }, "regras": [ { "__proto__": { "x": 1 }, "gatilho": { "tipo": "rolagem" }, "evento": "chamar" } ] }
    }`);
    const c = normalizar(entrada);
    expect(({} as Record<string, unknown>).poluido).toBeUndefined();
    expect(Object.keys(c.eventos)).toEqual([]);
    expect(c.personagem.cor).toBe(PADRAO.personagem.cor);
    expect(Object.prototype.hasOwnProperty.call(c.deteccao.mapa, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(c.deteccao.mapa, "constructor")).toBe(false);
    expect(JSON.stringify(c)).not.toContain("poluido");
  });

  it("limita a quantidade de eventos", () => {
    const eventos = Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`ev${i}`, { humor: "feliz" }]));
    expect(Object.keys(normalizar({ eventos }).eventos).length).toBeLessThanOrEqual(40);
  });

  it("não trava com entrada longa (ReDoS)", () => {
    const longo = "rgb(" + " ".repeat(100_000) + "x";
    const inicio = performance.now();
    normalizar({ personagem: { cor: longo }, clique: { link: "https://" + "a".repeat(100_000) }, deteccao: { regras: [{ gatilho: { tipo: "aparece", seletor: ".".repeat(100_000) + "{" }, evento: "erro" }] } });
    corValida(longo);
    seletorValido("a ".repeat(50_000) + "{");
    expect(performance.now() - inicio).toBeLessThan(200);
  });
});

describe("normalizar: regras de detecção", () => {
  const regra = (gatilho: unknown, evento = "compra", extra: object = {}) => normalizar({ deteccao: { regras: [{ gatilho, evento, ...extra }] } }).deteccao.regras;

  it("tem a camada do dataLayer ligada e o mapeamento padrão", () => {
    const d = normalizar({}).deteccao;
    expect(d.dataLayer).toBe(true);
    expect(d.mapa).toMatchObject({ purchase: "compra", add_to_cart: "carrinho", begin_checkout: "novidade", view_search_results: "semResultado", sign_up: "carrinho", generate_lead: "carrinho", exception: "erro" });
    expect(d.regras).toEqual([]);
  });

  it("aceita os gatilhos conhecidos", () => {
    expect(regra({ tipo: "endereco", modo: "contem", valor: "/obrigado" })[0]).toMatchObject({ gatilho: { tipo: "endereco", modo: "contem", valor: "/obrigado" }, evento: "compra", limite: "pagina" });
    expect(regra({ tipo: "clique", texto: "Comprar" }, "carrinho", { limite: "visita" })[0]).toMatchObject({ gatilho: { tipo: "clique", texto: "Comprar", seletor: null }, limite: "visita" });
    expect(regra({ tipo: "aparece", seletor: ".mensagem-erro" }, "erro")[0].gatilho).toEqual({ tipo: "aparece", seletor: ".mensagem-erro" });
    expect(regra({ tipo: "tempo", segundos: 30 }, "chamar")).toHaveLength(1);
    expect(regra({ tipo: "rolagem" }, "chamar")).toHaveLength(1);
  });

  it("descarta gatilho desconhecido e evento desconhecido", () => {
    expect(regra({ tipo: "regex", valor: ".*" })).toEqual([]);
    expect(regra({ tipo: "endereco", valor: "/x" }, "explodir")).toEqual([]);
  });

  it("tempo e rolagem só valem para chamar", () => {
    expect(regra({ tipo: "tempo", segundos: 10 }, "compra")).toEqual([]);
    expect(regra({ tipo: "rolagem" }, "erro")).toEqual([]);
    expect(regra({ tipo: "tempo", segundos: 0 }, "chamar")).toEqual([]);
  });

  it("descarta seletor com código", () => {
    for (const s of ["a{color:red}", "</style><script>", "a;b", "div[style=\"x:url(javascript:alert(1))\"]", "@import 'x'", "a\\62", "javascript:alert(1)"])
      expect(regra({ tipo: "aparece", seletor: s }, "erro"), s).toEqual([]);
    expect(seletorValido('form#checkout button[type="submit"]')).toBe('form#checkout button[type="submit"]');
  });

  it("limita a quantidade de regras e o tamanho dos textos", () => {
    const regras = Array.from({ length: 100 }, (_, i) => ({ gatilho: { tipo: "endereco", valor: `/p${i}` }, evento: "compra" }));
    expect(normalizar({ deteccao: { regras } }).deteccao.regras).toHaveLength(MAX_REGRAS);
    expect(regra({ tipo: "clique", texto: "x".repeat(61) })).toEqual([]);
    expect(regra({ tipo: "endereco", valor: "/".repeat(201) })).toEqual([]);
  });

  it("aceita eventos novos do site nas regras", () => {
    const c = normalizar({ eventos: { cadastro: { humor: "feliz" } }, deteccao: { regras: [{ gatilho: { tipo: "endereco", valor: "/bem-vindo" }, evento: "cadastro" }] } });
    expect(c.deteccao.regras[0].evento).toBe("cadastro");
  });

  it("mapa editável: troca, desliga e ignora nomes inválidos", () => {
    const m = normalizar({ deteccao: { mapa: { purchase: "cupom", exception: null, "Evento Ruim": "compra", add_to_cart: "inexistente" } } }).deteccao.mapa;
    expect(m.purchase).toBe("cupom");
    expect(m.exception).toBeNull();
    expect(m.add_to_cart).toBe("carrinho");
    expect(m["Evento Ruim"]).toBeUndefined();
  });

  it("mesclar mantém as regras e compactar leva só o que mudou", () => {
    const c = normalizar({ deteccao: { regras: [{ gatilho: { tipo: "rolagem" }, evento: "chamar" }] } });
    expect(mesclar(c, { personagem: { cor: "azul" } }).deteccao.regras).toHaveLength(1);
    expect(compactar(c).deteccao?.regras).toHaveLength(1);
    expect(compactar(normalizar({})).deteccao).toBeUndefined();
  });
});
