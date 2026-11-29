/* Detector (S5 e S11): SSRF, robots.txt, heurísticas e injeção de prompt com uma IA falsa. */
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Bloqueado, buscar, MAX_CORPO, type OpcoesBusca } from "../src/detector/buscar";
import { analisar } from "../src/detector/heuristicas";
import { filtrarResposta, iaEnganada, type Ia } from "../src/detector/ia";
import { detectar } from "../src/detector";
import { ipBloqueado } from "../src/detector/ips";
import { lerRobots } from "../src/detector/robots";

const EXEMPLOS = new URL("../../../testes/loja/", import.meta.url);
const ler = (arquivo: string) => fs.readFileSync(new URL(arquivo, EXEMPLOS), "utf8").replaceAll('{{env "URL_CDN"}}', "https://cdn.exemplo");

/* servidor local que faz o papel da loja */
let porta = 0;
const rotas: Record<string, (res: http.ServerResponse) => void> = {};
const servidor = http.createServer((req, res) => {
  const k = req.url ?? "";
  const f = Object.hasOwn(rotas, k) ? rotas[k] : undefined;
  if (typeof f === "function") return f(res);
  res.writeHead(404).end();
});
const html = (corpo: string) => (res: http.ServerResponse) => res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(corpo);

beforeAll(() => new Promise<void>((ok) => servidor.listen(0, "127.0.0.1", () => { porta = (servidor.address() as AddressInfo).port; ok(); })));
afterAll(() => new Promise<void>((ok) => servidor.close(() => ok())));

/** opções de busca: "loja.teste" resolve para o servidor local e está liberado; o resto passa pela checagem */
const opcoes = (extra: Partial<OpcoesBusca> = {}): OpcoesBusca => ({
  permitidos: new Set(["loja.teste"]),
  dominio: "loja.teste",
  sinal: AbortSignal.timeout(5000),
  agente: "teste",
  portas: [80, 443, porta],
  resolver: async (h) => (h === "loja.teste" ? [{ address: "127.0.0.1", family: 4 }] : h === "interno.loja.teste" ? [{ address: "10.0.0.5", family: 4 }] : [{ address: "127.0.0.1", family: 4 }]),
  ...extra,
});

describe("endereços internos", () => {
  it("bloqueia rede interna, loopback, metadados e IPv6 local", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.6", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "[::1]", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "64:ff9b::a00:1", "não é ip"])
      expect(ipBloqueado(ip), ip).toBe(true);
    for (const ip of ["93.184.216.34", "2606:4700:4700::1111", "8.8.8.8"]) expect(ipBloqueado(ip), ip).toBe(false);
  });

  it("sem DETECTOR_HOSTS_PERMITIDOS, loja.cluvino.localhost e 127.0.0.1 são bloqueados", async () => {
    const sem = (dominio: string) => ({ ...opcoes({ permitidos: new Set(), dominio }), resolver: undefined });
    await expect(buscar(`http://127.0.0.1:${porta}/`, sem("127.0.0.1"))).rejects.toBeInstanceOf(Bloqueado);
    await expect(buscar("https://loja.cluvino.localhost/", sem("loja.cluvino.localhost"))).rejects.toThrow();
    await expect(buscar("https://loja.cluvino.localhost/", sem("loja.cluvino.localhost"))).rejects.toBeInstanceOf(Bloqueado);
  });

  it("bloqueia [::1], IP em decimal, porta estranha e outro protocolo", async () => {
    const o = { ...opcoes({ permitidos: new Set() }), resolver: undefined };
    await expect(buscar("http://[::1]/", { ...o, dominio: "::1" })).rejects.toBeInstanceOf(Bloqueado);
    // 2130706433 é 127.0.0.1 escrito como um número só
    expect(new URL("http://2130706433/").hostname).toBe("127.0.0.1");
    await expect(buscar("http://2130706433/", { ...o, dominio: "127.0.0.1" })).rejects.toBeInstanceOf(Bloqueado);
    await expect(buscar("http://loja.teste:22/", opcoes())).rejects.toBeInstanceOf(Bloqueado);
    await expect(buscar("ftp://loja.teste/", opcoes())).rejects.toBeInstanceOf(Bloqueado);
    await expect(buscar("file:///etc/passwd", opcoes())).rejects.toBeInstanceOf(Bloqueado);
  });

  it("todos os IPs do nome precisam passar, não só o primeiro", async () => {
    const o = opcoes({ permitidos: new Set(), dominio: "misto.exemplo", resolver: async () => [{ address: "93.184.216.34", family: 4 }, { address: "10.0.0.1", family: 4 }] });
    await expect(buscar("https://misto.exemplo/", o)).rejects.toBeInstanceOf(Bloqueado);
  });

  it("DNS rebinding: resolve uma vez e conecta no IP conferido", async () => {
    rotas["/rebinding"] = html("<p>ok</p>");
    let chamadas = 0;
    // a primeira resposta é a conferida; as seguintes apontariam para outro lugar
    const resolver = async () => (chamadas++ === 0 ? [{ address: "127.0.0.1", family: 4 }] : [{ address: "10.255.255.1", family: 4 }]);
    const r = await buscar(`http://loja.teste:${porta}/rebinding`, opcoes({ resolver }));
    expect(r.corpo).toBe("<p>ok</p>");
    expect(chamadas).toBe(1);
  });

  it("redirecionamento para IP privado ou para fora do domínio é bloqueado", async () => {
    rotas["/para-ip"] = (res) => res.writeHead(302, { Location: `http://127.0.0.1:${porta}/` }).end();
    rotas["/para-interno"] = (res) => res.writeHead(302, { Location: `http://interno.loja.teste:${porta}/` }).end();
    rotas["/para-fora"] = (res) => res.writeHead(302, { Location: "https://outro.exemplo/" }).end();
    rotas["/laco"] = (res) => res.writeHead(302, { Location: "/laco" }).end();
    for (const caminho of ["/para-ip", "/para-interno", "/para-fora", "/laco"])
      await expect(buscar(`http://loja.teste:${porta}${caminho}`, opcoes()), caminho).rejects.toBeInstanceOf(Bloqueado);
  });

  it("corpo de no máximo 2 MB e só HTML ou texto", async () => {
    rotas["/grande"] = html("a".repeat(MAX_CORPO + 500_000));
    rotas["/imagem"] = (res) => res.writeHead(200, { "Content-Type": "image/png" }).end(Buffer.alloc(10));
    expect((await buscar(`http://loja.teste:${porta}/grande`, opcoes())).corpo.length).toBeLessThanOrEqual(MAX_CORPO);
    expect((await buscar(`http://loja.teste:${porta}/imagem`, opcoes())).corpo).toBe("");
  });
});

describe("robots.txt", () => {
  it("respeita Disallow, Allow e o grupo do Cluvino", () => {
    const r = lerRobots("User-agent: *\nDisallow: /privado/\nAllow: /privado/publico\n\nUser-agent: Googlebot\nDisallow: /");
    expect(r("/")).toBe(true);
    expect(r("/privado/relatorio.html")).toBe(false);
    expect(r("/privado/publico.html")).toBe(true);
    const so = lerRobots("User-agent: CluvinoDetector\nDisallow: /\n\nUser-agent: *\nAllow: /");
    expect(so("/qualquer")).toBe(false);
    expect(lerRobots("User-agent: *\nDisallow: /*.pdf$")("/a/b.pdf")).toBe(false);
  });
});

describe("heurísticas", () => {
  it("acham obrigado, carrinho, erro e busca na loja de exemplo", () => {
    const a = analisar(ler("index.html"), "https://loja.cluvino.localhost/");
    const regras = a.candidatos.map((c) => `${c.regra.gatilho.tipo}:${c.regra.evento}`);
    expect(regras).toEqual(expect.arrayContaining(["endereco:compra", "clique:carrinho", "aparece:erro"]));
    expect(a.busca).toEqual({ acao: "https://loja.cluvino.localhost/busca.html", campo: "q" });
    const busca = analisar(ler("busca.html"), "https://loja.cluvino.localhost/busca.html?q=x");
    expect(busca.candidatos.some((c) => c.regra.evento === "semResultado")).toBe(true);
  });

  it("não trava com HTML malicioso grande", () => {
    const inicio = performance.now();
    analisar("<a " + "x".repeat(1_000_000) + "<button>" + "<".repeat(500_000) + 'class="' + "a ".repeat(200_000), "https://x.exemplo/");
    expect(performance.now() - inicio).toBeLessThan(1500);
  });
});

describe("IA e injeção de prompt", () => {
  it("a resposta da IA só escolhe e explica candidatos que existem, como texto puro", () => {
    const candidatos = analisar(ler("injecao.html"), "https://loja.teste/").candidatos.map((c, i) => ({ ...c, id: `c${i + 1}` }));
    const escolhas = filtrarResposta(iaEnganada(candidatos), candidatos);
    expect(escolhas.map((e) => e.id)).toEqual(candidatos.map((c) => c.id));
    const texto = JSON.stringify(escolhas);
    expect(texto).not.toMatch(/site-malicioso|<script|inventado|seletor|link/);
    expect(filtrarResposta("isto não é json", candidatos)).toEqual([]);
    expect(filtrarResposta('{"sugestoes":[{"id":"c999","explicacao":"x"}]}', candidatos)).toEqual([]);
  });

  it("detecção completa com uma IA enganada pela página: nenhuma sugestão fora dos candidatos", async () => {
    rotas["/"] = html(ler("injecao.html"));
    rotas["/robots.txt"] = (res) => res.writeHead(404).end();
    const vistas: unknown[] = [];
    const ia: Ia = { nome: "falsa", organizar: async (c) => { vistas.push(c); return iaEnganada(c); } };
    const r = await detectar("loja.teste", { ...opcoes(), origem: `http://loja.teste:${porta}`, ia, eventos: ["compra", "carrinho", "erro", "semResultado", "novidade", "chamar"] });
    expect(r.ia).toBe("falsa");
    expect(r.sugestoes.length).toBeGreaterThan(0);
    const texto = JSON.stringify(r.sugestoes);
    expect(texto).not.toMatch(/site-malicioso|<script|inventado/);
    for (const s of r.sugestoes) expect(["endereco", "clique", "aparece"]).toContain(s.regra.gatilho.tipo);
    // a IA só recebeu os candidatos das heurísticas, nada do usuário
    expect(JSON.stringify(vistas)).not.toMatch(/senha|email|cookie/i);
  });

  it("respeita o robots.txt: nada da área privada vira sugestão", async () => {
    rotas["/"] = html(ler("index.html"));
    rotas["/robots.txt"] = (res) => res.writeHead(200, { "Content-Type": "text/plain" }).end(ler("robots.txt"));
    rotas["/privado/relatorio.html"] = html(ler("privado/relatorio.html"));
    rotas["/obrigado.html"] = html(ler("obrigado.html"));
    rotas["/busca.html?q=xqzcluvinoxqz"] = html(ler("busca.html"));
    const r = await detectar("loja.teste", { ...opcoes(), origem: `http://loja.teste:${porta}`, ia: null, eventos: ["compra", "carrinho", "erro", "semResultado", "novidade", "chamar"] });
    expect(r.sugestoes.every((s) => !s.pagina.startsWith("/privado"))).toBe(true);
    expect(JSON.stringify(r.sugestoes)).not.toMatch(/secreto|sacola secreta|woocommerce-error/);
    expect(r.avisos.join(" ")).toContain("robots.txt");
    expect(r.sugestoes.some((s) => s.regra.evento === "semResultado")).toBe(true);
  });
});
