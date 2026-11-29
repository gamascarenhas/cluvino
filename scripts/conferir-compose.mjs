/* Confere o endurecimento dos contêineres (S8) no compose já resolvido.
   Uso: docker compose --profile testes config --format json | node scripts/conferir-compose.mjs */
import { readFileSync } from "node:fs";

const { services } = JSON.parse(readFileSync(0, "utf8"));
// só o nginx expõe portas para fora (proxy em dev, web em produção)
const PODE_EXPOR = new Set(["proxy", "web"]);
const erros = [];

for (const [nome, s] of Object.entries(services)) {
  const falha = (msg) => erros.push(`${nome}: ${msg}`);
  if (!s.user || /^(root|0)(:|$)/.test(String(s.user))) falha("precisa de usuário sem privilégio (user)");
  if (s.read_only !== true) falha("precisa de read_only: true");
  if (!(s.cap_drop ?? []).includes("ALL")) falha("precisa de cap_drop: [ALL]");
  if ((s.cap_add ?? []).length) falha(`não pode ter cap_add (${s.cap_add})`);
  if (!(s.security_opt ?? []).includes("no-new-privileges:true")) falha("precisa de security_opt no-new-privileges:true");
  if (!s.mem_limit) falha("precisa de mem_limit");
  if (!s.cpus) falha("precisa de cpus");
  if (s.privileged) falha("não pode ser privileged");
  if ((s.volumes ?? []).some((v) => String(v.source ?? v).includes("docker.sock"))) falha("não pode montar o docker.sock");
  if ((s.ports ?? []).length && !PODE_EXPOR.has(nome)) falha("não pode expor portas");
}

if (erros.length) {
  console.error(erros.join("\n"));
  process.exit(1);
}
console.log(`compose: ${Object.keys(services).length} serviços endurecidos`);
