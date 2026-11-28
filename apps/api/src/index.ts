/* Entrada da API: migra o banco, sobe o servidor e agenda a limpeza diária. */
import { fileURLToPath } from "node:url";
import { ambiente } from "./ambiente";
import { banco, consulta, migrar } from "./banco";
import { criarApp } from "./app";
import { log } from "./log";

const pasta = process.env.PASTA_MIGRACOES ?? fileURLToPath(new URL("../migracoes", import.meta.url));
await migrar(pasta);

const { app, limpar } = criarApp();
const servidor = app.listen(ambiente.porta, () => log.info("API no ar", { porta: ambiente.porta, producao: ambiente.producao }));
// POR QUE: tempo máximo para ler cabeçalho e corpo, contra conexões lentas de propósito (Slowloris) (S9).
servidor.headersTimeout = 10_000;
servidor.requestTimeout = 30_000;
servidor.keepAliveTimeout = 5_000;
servidor.maxRequestsPerSocket = 1000;

/* Retenção (S10): sessões e tokens vencidos saem todo dia; detecções com mais de 90 dias também. */
async function limpeza() {
  try {
    await consulta("delete from sessoes where expira_em < now() or usado_em < now() - interval '7 days'");
    await consulta("delete from recuperacoes where expira_em < now() - interval '1 day'");
    await consulta("delete from verificacoes_email where expira_em < now() - interval '1 day'");
    await consulta("delete from deteccoes where criado_em < now() - interval '90 days'");
    await consulta("delete from auditoria where criado_em < now() - interval '365 days'");
    log.info("limpeza diária feita");
  } catch (e) {
    log.erro("falha na limpeza diária", { erro: (e as Error).message });
  }
}
void limpeza();
setInterval(() => void limpeza(), 24 * 3600_000).unref();
setInterval(limpar, 5 * 60_000).unref();

const desligar = () => {
  log.info("desligando");
  servidor.close(() => void banco.end().then(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on("SIGTERM", desligar);
process.on("SIGINT", desligar);
