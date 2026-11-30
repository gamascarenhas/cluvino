/* Rotas públicas /v1, usadas pelo widget no site dos clientes. Só devolvem a configuração. */
import { normalizar } from "@cluvino/config";
import { createHash } from "node:crypto";
import { Router } from "express";
import { consulta } from "../banco";
import { Taxa } from "../seguranca/limite";
import { idSiteValido } from "../seguranca/tokens";

export const publicas = Router();
const taxa = new Taxa(300);

/** Host do Origin ou, na falta dele, do Referer. */
function hostDeOrigem(origin?: string, referer?: string): string | null {
  for (const v of [origin, referer]) {
    if (!v || v === "null") continue;
    try { return new URL(v).hostname.toLowerCase(); } catch { /* segue */ }
  }
  return null;
}

publicas.get("/sites/:arquivo", async (req, res) => {
  res.set({
    "Access-Control-Allow-Origin": "*",
    "Cross-Origin-Resource-Policy": "cross-origin",
    // POR QUE: o CDN na frente guarda a resposta; um pico de visitas num cliente não chega à API (S9).
    "Cache-Control": "public, max-age=300",
  });
  if (!taxa.permitir(req.ip ?? "?")) {
    // POR QUE: no-store, senão o CDN guardaria o 429 de um visitante e o entregaria a todos os da loja
    res.set({ "Retry-After": "60", "Cache-Control": "no-store" }).status(429).json({ erro: "Muitas requisições." });
    return;
  }
  const id = /^(.{1,20})\.json$/.exec(req.params.arquivo)?.[1] ?? "";
  // POR QUE: ID fora do formato responde 404 sem consultar o banco (S4).
  if (!idSiteValido(id)) {
    res.status(404).json({ erro: "Site não encontrado." });
    return;
  }
  // só publica site de conta com e-mail confirmado (S3)
  const r = await consulta<{ config: unknown; dominio: string | null }>(
    "select s.config, s.dominio from sites s join usuarios u on u.id = s.usuario_id where s.id = $1 and u.email_verificado_em is not null",
    [id],
  );
  const site = r.rows[0];
  if (!site) {
    res.status(404).json({ erro: "Site não encontrado." });
    return;
  }

  // POR QUE: só conta como instalado quando o pedido vem do domínio cadastrado (ou de um subdomínio dele).
  // Sem Origin/Referer, ou de outro domínio, a configuração sai igual, mas não marca instalação.
  const host = hostDeOrigem(req.get("origin"), req.get("referer"));
  if (site.dominio && host && (host === site.dominio || host.endsWith(`.${site.dominio}`))) {
    await consulta("update sites set visto_em = now() where id = $1 and (visto_em is null or visto_em < now() - interval '1 minute')", [id]);
  }

  const corpo = JSON.stringify(normalizar(site.config));
  const etag = `"${createHash("sha256").update(corpo).digest("base64url").slice(0, 27)}"`;
  res.set("ETag", etag);
  if (req.get("if-none-match") === etag) {
    res.status(304).end();
    return;
  }
  res.type("application/json").send(corpo);
});
