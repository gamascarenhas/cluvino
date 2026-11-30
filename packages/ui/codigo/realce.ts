/* Realce de sintaxe mínimo para os trechos que o Cluvino mostra: HTML, JavaScript e JSON.
   Cada trecho vira um tipo, e o tipo vira uma das cores dos personagens (--codigo-*). */
export type TipoTrecho =
  | "texto" | "comentario" | "string" | "chave" | "sinal" | "tag" | "atributo" | "numero" | "palavra" | "funcao";
export interface Trecho { tipo: TipoTrecho; texto: string }

const REGRA = new RegExp([
  String.raw`(?<comentario><!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|\/\/[^\n]*)`,
  // chave de objeto: "chave": ou chave: (mas não o https: de um endereço)
  String.raw`(?<chave>"(?:[^"\\\n]|\\.)*"(?=\s*:)|[A-Za-z_$][\w$]*(?=\s*:(?!\/)))`,
  String.raw`(?<string>"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\x60(?:[^\x60\\]|\\.)*\x60)`,
  String.raw`(?<abre><\/?)(?<tag>[A-Za-z][\w-]*)`,
  String.raw`(?<seta>=>)`,
  String.raw`(?<fecha>\/?>)`,
  String.raw`(?<atributo>[A-Za-z_:@][\w:.-]*(?==(?!=)))`,
  String.raw`(?<numero>\b\d+(?:\.\d+)?\b|\b(?:true|false|null|undefined)\b)`,
  String.raw`(?<palavra>\b(?:function|const|let|var|return|async|await|new|if|else|import|export|from)\b)`,
  String.raw`(?<funcao>[A-Za-z_$][\w$]*(?=\())`,
].join("|"), "g");

const SIMPLES = ["comentario", "chave", "string", "atributo", "numero", "palavra", "funcao"] as const;

export function realcar(codigo: string): Trecho[] {
  const trechos: Trecho[] = [];
  const somar = (tipo: TipoTrecho, texto: string) => {
    const ultimo = trechos[trechos.length - 1];
    if (ultimo?.tipo === tipo) ultimo.texto += texto; else trechos.push({ tipo, texto });
  };
  let fim = 0;
  for (const m of codigo.matchAll(REGRA)) {
    if (m.index > fim) somar("texto", codigo.slice(fim, m.index));
    const g = m.groups!;
    if (g.abre) { somar("sinal", g.abre); somar("tag", g.tag); }
    else if (g.seta) somar("texto", g.seta);
    else if (g.fecha) somar("sinal", g.fecha);
    else somar(SIMPLES.find((t) => g[t] !== undefined)!, m[0]);
    fim = m.index + m[0].length;
  }
  if (fim < codigo.length) somar("texto", codigo.slice(fim));
  return trechos;
}
