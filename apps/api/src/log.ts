/* Log estruturado em JSON, uma linha por evento.
   POR QUE: nunca vai para o log senha, token, cookie, código de 2FA, corpo de requisição de conta nem a
   configuração inteira; e-mail só mascarado. Log vazado não pode virar acesso a conta (S4). */

type Campos = Record<string, unknown>;

const escrever = (nivel: "info" | "aviso" | "erro", msg: string, campos: Campos = {}) => {
  const linha = JSON.stringify({ tempo: new Date().toISOString(), nivel, msg, ...campos });
  if (nivel === "erro") console.error(linha);
  else console.log(linha);
};

export const log = {
  info: (msg: string, c?: Campos) => escrever("info", msg, c),
  aviso: (msg: string, c?: Campos) => escrever("aviso", msg, c),
  erro: (msg: string, c?: Campos) => escrever("erro", msg, c),
};

/** g***@dominio.com */
export function mascarar(email: string): string {
  const [nome, dominio] = email.split("@");
  if (!dominio) return "***";
  return `${nome.slice(0, 1)}***@${dominio}`;
}
