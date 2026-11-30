/* Plugin de markdown (Sätteri, o processador do Astro 7): troca https://cluvino.com, app., docs., api. e cdn.
   pelo endereço de cada aplicação no ambiente (URL_SITE, URL_APP...). O conteúdo é escrito com o domínio de
   produção; em dev vira .localhost. */
const SUBDOMINIOS = { "": "URL_SITE", "app.": "URL_APP", "docs.": "URL_DOCS", "api.": "URL_API", "cdn.": "URL_CDN" };

export function trocador(env = process.env) {
  const destino = Object.fromEntries(Object.entries(SUBDOMINIOS).map(([sub, nome]) => {
    if (!env[nome]) throw new Error(`[docs] falta a variável ${nome}`);
    return [sub, env[nome].replace(/\/$/, "")];
  }));
  // só endereços com https:// na frente; e-mails como privacidade@cluvino.com ficam como estão
  return (texto) => texto.replace(/https:\/\/(app\.|docs\.|api\.|cdn\.)?cluvino\.com/g, (_, sub = "") => destino[sub]);
}

/** links, texto, código em linha e blocos de código (antes do Expressive Code, que roda no hast) */
export function dominios(env = process.env) {
  const trocar = trocador(env);
  const campo = (chave) => (no, ctx) => {
    const novo = trocar(no[chave]);
    if (novo !== no[chave]) ctx.setProperty(no, chave, novo);
  };
  return {
    name: "cluvino-dominios",
    link: campo("url"), definition: campo("url"), image: campo("url"),
    text: campo("value"), inlineCode: campo("value"), code: campo("value"), html: campo("value"),
  };
}
