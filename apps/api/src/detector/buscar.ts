/* Busca de páginas do detector, protegida contra SSRF (S5 e seção 10).
   - só http e https, só as portas 80 e 443;
   - resolve o DNS uma vez, confere todos os IPs e conecta no IP conferido, mandando o nome no Host e no SNI.
     POR QUE: um DNS que muda de resposta entre a checagem e a conexão (DNS rebinding) não troca o IP no caminho;
   - no máximo 3 redirecionamentos, cada um checado de novo, e só dentro do domínio do site;
   - corpo de no máximo 2 MB, só HTML ou texto, e prazo comum a toda a detecção;
   - nunca executa JavaScript: só lê o texto. */
import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import tls from "node:tls";
import { ipBloqueado } from "./ips";

export const MAX_CORPO = 2 * 1024 * 1024;
const MAX_REDIRECIONAMENTOS = 3;

export class Bloqueado extends Error {}

export interface OpcoesBusca {
  /** hosts internos liberados (DETECTOR_HOSTS_PERMITIDOS); vazio em produção */
  permitidos: ReadonlySet<string>;
  /** o domínio do site: só ele e os subdomínios dele podem ser visitados */
  dominio: string;
  /** prazo de toda a detecção */
  sinal: AbortSignal;
  agente: string;
  /** certificados extras (a CA local do nginx em desenvolvimento) */
  ca?: string;
  /** só para os testes: portas além de 80 e 443 */
  portas?: number[];
  /** só para os testes: como resolver um nome */
  resolver?: (host: string) => Promise<{ address: string; family: number }[]>;
}

export interface Resposta { url: string; status: number; tipo: string; corpo: string }

const resolverPadrao = (host: string) => dns.lookup(host, { all: true, verbatim: true });

/** O host está no domínio do site (ele mesmo, um subdomínio, ou o domínio pai do www). */
export function noDominio(host: string, dominio: string): boolean {
  const h = host.toLowerCase(), d = dominio.toLowerCase();
  return h === d || h.endsWith(`.${d}`) || d.endsWith(`.${h}`) && d.split(".").length - h.split(".").length === 1;
}

/** Confere o endereço e devolve o IP em que a conexão vai ser feita. */
async function destino(url: URL, o: OpcoesBusca): Promise<{ address: string; family: number }> {
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Bloqueado("só http e https");
  if (url.port && !(o.portas ?? [80, 443]).includes(Number(url.port))) throw new Bloqueado("só as portas 80 e 443");
  if (url.username || url.password) throw new Bloqueado("endereço com usuário e senha");
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!noDominio(host, o.dominio)) throw new Bloqueado("fora do domínio do site");
  const liberado = o.permitidos.has(host);
  const ips = await (o.resolver ?? resolverPadrao)(host);
  if (!ips.length) throw new Bloqueado("nome não resolvido");
  // todos os IPs precisam passar, não só o primeiro
  if (!liberado && ips.some((ip) => ipBloqueado(ip.address))) throw new Bloqueado("endereço interno");
  return ips[0];
}

/** Um pedido GET, conectado no IP já conferido. */
function pedir(url: URL, ip: { address: string; family: number }, o: OpcoesBusca): Promise<Resposta & { local?: string }> {
  return new Promise((ok, falha) => {
    const seguro = url.protocol === "https:";
    const opcoes: https.RequestOptions = {
      method: "GET",
      hostname: url.hostname.replace(/^\[|\]$/g, ""),
      port: url.port || (seguro ? 443 : 80),
      path: url.pathname + url.search,
      headers: { "User-Agent": o.agente, Accept: "text/html,text/plain;q=0.9", "Accept-Encoding": "identity" },
      // conecta no IP conferido; o nome segue no Host e no SNI
      lookup: (_h, _op, cb) => {
        const opts = _op as { all?: boolean };
        if (opts?.all) (cb as unknown as (e: null, a: { address: string; family: number }[]) => void)(null, [ip]);
        else (cb as (e: null, a: string, f: number) => void)(null, ip.address, ip.family);
      },
      signal: o.sinal,
      timeout: 10_000,
      ...(seguro ? { servername: url.hostname, ca: o.ca ? [...tls.rootCertificates, o.ca] : undefined } : {}),
    };
    const req = (seguro ? https : http).request(opcoes, (res) => {
      const tipo = String(res.headers["content-type"] ?? "");
      const local = typeof res.headers.location === "string" ? res.headers.location : undefined;
      if ((res.statusCode ?? 0) >= 300 && (res.statusCode ?? 0) < 400) { res.resume(); return ok({ url: url.href, status: res.statusCode!, tipo, corpo: "", local }); }
      if (!/^(text\/html|application\/xhtml\+xml|text\/plain)/i.test(tipo)) { res.resume(); return ok({ url: url.href, status: res.statusCode ?? 0, tipo, corpo: "" }); }
      const partes: Buffer[] = [];
      let tamanho = 0;
      res.on("data", (c: Buffer) => {
        tamanho += c.length;
        if (tamanho > MAX_CORPO) { req.destroy(); return ok({ url: url.href, status: res.statusCode ?? 0, tipo, corpo: Buffer.concat(partes).toString("utf8") }); }
        partes.push(c);
      });
      res.on("end", () => ok({ url: url.href, status: res.statusCode ?? 0, tipo, corpo: Buffer.concat(partes).toString("utf8") }));
      res.on("error", falha);
    });
    req.on("timeout", () => req.destroy(new Error("tempo esgotado")));
    req.on("error", falha);
    req.end();
  });
}

/** Busca uma página seguindo no máximo 3 redirecionamentos, cada um checado de novo. */
export async function buscar(endereco: string, o: OpcoesBusca): Promise<Resposta> {
  let url = new URL(endereco);
  for (let i = 0; i <= MAX_REDIRECIONAMENTOS; i++) {
    const ip = await destino(url, o);
    const r = await pedir(url, ip, o);
    if (!r.local) return r;
    url = new URL(r.local, url);
  }
  throw new Bloqueado("redirecionamentos demais");
}
