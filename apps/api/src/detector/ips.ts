/* Endereços que o detector nunca visita: rede interna, loopback, link-local, multicast e reservados.
   POR QUE: o detector baixa páginas de um domínio que o cliente digitou. Sem isso, um domínio que aponta para
   127.0.0.1, 169.254.169.254 (metadados da nuvem) ou para a rede do Docker vira uma porta para dentro (SSRF, S5). */
import { BlockList, isIP } from "node:net";

const bloqueados = new BlockList();
for (const [rede, prefixo] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) bloqueados.addSubnet(rede, prefixo, "ipv4");
for (const [rede, prefixo] of [
  ["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["fec0::", 10], ["ff00::", 8], ["2001:db8::", 32], ["100::", 64], ["2001::", 23],
] as const) bloqueados.addSubnet(rede, prefixo, "ipv6");

/** IPv4 escondido dentro de um IPv6 (::ffff:7f00:1, ::ffff:127.0.0.1, 64:ff9b::7f00:1). */
function ipv4Embutido(ip: string): string | null {
  const m = /^(?:::ffff:|::ffff:0:|64:ff9b::)(.+)$/i.exec(ip);
  if (!m) return null;
  if (isIP(m[1]) === 4) return m[1];
  const g = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(m[1]);
  if (!g) return null;
  const a = parseInt(g[1], 16), b = parseInt(g[2], 16);
  return `${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`;
}

/** true se o IP é de rede interna ou reservado (ou nem é um IP). */
export function ipBloqueado(ip: string): boolean {
  const limpo = ip.replace(/^\[|\]$/g, "");
  const versao = isIP(limpo);
  if (versao === 0) return true;
  if (versao === 6) {
    const v4 = ipv4Embutido(limpo);
    if (v4) return bloqueados.check(v4, "ipv4");
    return bloqueados.check(limpo, "ipv6");
  }
  return bloqueados.check(limpo, "ipv4");
}
