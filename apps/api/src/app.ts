/* Monta o Express: segurança na borda, rotas públicas /v1, rotas do app /api e tratamento de erro. */
import { randomUUID } from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import { ambiente } from "./ambiente";
import { consulta } from "./banco";
import { log } from "./log";
import { conta } from "./rotas/conta";
import { contas, tentativasLogin, tentativasRecuperacao } from "./rotas/contas";
import { publicas } from "./rotas/publicas";
import { deteccao } from "./rotas/deteccao";
import { sites } from "./rotas/sites";
import { Taxa } from "./seguranca/limite";
import { carregarSessao } from "./sessao";
import { ErroHttp } from "./validacao";

const MAX_EM_ANDAMENTO = 200;
const taxaApp = new Taxa(600);
const taxaCsp = new Taxa(30);

export function criarApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("etag", false);
  // POR QUE: a API só é alcançada pelo Caddy, então confia em um salto de X-Forwarded-For. Sem isso, todo mundo
  // aparece com o IP do Caddy e o limite de tentativas de um atacante bloquearia todos os usuários (S4).
  app.set("trust proxy", 1);

  // POR QUE: sobrecarregada, a API responde 503 na hora em vez de enfileirar até cair (S9).
  let emAndamento = 0;
  app.use((_req, res, proximo) => {
    if (emAndamento >= MAX_EM_ANDAMENTO) {
      res.set("Retry-After", "5").status(503).json({ erro: "O serviço está ocupado. Tente de novo em instantes." });
      return;
    }
    emAndamento++;
    res.on("close", () => emAndamento--);
    proximo();
  });

  // código de rastreio e log da requisição (sem corpo, cookie ou query)
  app.use((req, res, proximo) => {
    const inicio = Date.now();
    res.locals.rastreio = randomUUID().slice(0, 8);
    res.on("finish", () => log.info("requisição", { rastreio: res.locals.rastreio, metodo: req.method, caminho: req.path, status: res.statusCode, ms: Date.now() - inicio }));
    proximo();
  });

  app.use(helmet({
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    hsts: ambiente.producao ? { maxAge: 63072000, includeSubDomains: true, preload: true } : false,
    crossOriginResourcePolicy: { policy: "same-origin" },
  }));

  // POR QUE: a CVE-2026-111497 (Node2Shell) é explorada pelo descompactador Brotli. O app não precisa de corpo
  // compactado, então qualquer Content-Encoding no corpo é recusado com 415, e o express.json não descompacta (S2).
  app.use((req, res, proximo) => {
    const ce = req.get("content-encoding");
    if (ce && ce.toLowerCase() !== "identity") {
      res.status(415).json({ erro: "Corpo compactado não é aceito.", rastreio: res.locals.rastreio });
      return;
    }
    proximo();
  });
  app.use(express.json({ limit: "64kb", inflate: false, type: ["application/json", "application/reports+json", "application/csp-report"] }));

  app.get("/saude", async (_req, res) => {
    await consulta("select 1");
    res.json({ ok: true });
  });

  app.use("/v1", publicas);

  const api = express.Router();
  api.use((req, res, proximo) => {
    if (!taxaApp.permitir(req.ip ?? "?")) {
      res.set("Retry-After", "60").status(429).json({ erro: "Muitas requisições. Espere um pouco.", rastreio: res.locals.rastreio });
      return;
    }
    proximo();
  });

  // Relatos de violação da CSP do app (report-to). Sem cookie e sem CSRF: só registra, com limite.
  api.post("/csp", (req, res) => {
    if (taxaCsp.permitir(req.ip ?? "?")) {
      const corpo = Array.isArray(req.body) ? req.body[0]?.body : (req.body?.["csp-report"] ?? req.body?.body);
      log.aviso("violação de CSP", {
        diretiva: String(corpo?.effectiveDirective ?? corpo?.["effective-directive"] ?? "").slice(0, 60),
        bloqueado: String(corpo?.blockedURL ?? corpo?.["blocked-uri"] ?? "").slice(0, 200),
      });
    }
    res.status(204).end();
  });

  // POR QUE: contra CSRF sem o pacote csurf (abandonado). Todo método que muda algo precisa vir do próprio app:
  // Origin igual a URL_APP ou, sem Origin, Sec-Fetch-Site same-origin. Com SameSite=Lax, isso basta (S4).
  api.use((req, res, proximo) => {
    if (req.method === "GET" || req.method === "HEAD") return proximo();
    const origin = req.get("origin");
    const ok = origin ? origin === ambiente.urlApp : req.get("sec-fetch-site") === "same-origin";
    if (!ok) {
      res.status(403).json({ erro: "Pedido recusado.", rastreio: res.locals.rastreio });
      return;
    }
    proximo();
  });

  api.use(carregarSessao);
  api.use(contas);
  api.use(conta);
  api.use("/sites", sites);
  api.use("/sites", deteccao);
  app.use("/api", api);

  app.use((_req, res) => { res.status(404).json({ erro: "Não encontrado.", rastreio: res.locals.rastreio }); });

  // POR QUE: o cliente recebe uma mensagem curta em português e um código de rastreio; o detalhe fica só no log.
  // Nunca sai stack trace, SQL ou caminho de arquivo (S4).
  app.use((e: unknown, _req: Request, res: Response, _proximo: NextFunction) => {
    const rastreio = res.locals.rastreio;
    if (e instanceof ErroHttp) {
      if (e.status === 429 && e.extra.esperaSegundos) res.set("Retry-After", String(e.extra.esperaSegundos));
      res.status(e.status).json({ erro: e.publica, ...e.extra, rastreio });
      return;
    }
    const status = typeof (e as { status?: unknown })?.status === "number" ? (e as { status: number }).status : 500;
    const mensagens: Record<number, string> = {
      400: "Pedido inválido.", 413: "O pedido é grande demais.", 415: "Formato não aceito.",
    };
    if (status >= 400 && status < 500) {
      res.status(status).json({ erro: mensagens[status] ?? "Pedido inválido.", rastreio });
      return;
    }
    log.erro("erro interno", { rastreio, erro: (e as Error)?.message, pilha: (e as Error)?.stack });
    res.status(500).json({ erro: "Algo deu errado do nosso lado. Tente de novo.", rastreio });
  });

  return { app, limpar: () => { taxaApp.limpar(); taxaCsp.limpar(); tentativasLogin.limpar(); tentativasRecuperacao.limpar(); } };
}
