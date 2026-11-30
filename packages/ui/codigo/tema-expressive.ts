/* Tema do Expressive Code (blocos de código da docs) com as mesmas cores do realce do BlocoCodigo.
   Formato de tema do VS Code; os valores saem do tokens.ts, gerado do tokens.json. */
import { tokens } from "../tokens/tokens";

const c = tokens.codigo;
const regra = (scope: string[], foreground: string, fontStyle?: string) =>
  ({ scope, settings: { foreground, ...(fontStyle && { fontStyle }) } });

export const temaCodigo = {
  name: "cluvino",
  type: "dark",
  colors: {
    "editor.background": c.fundo,
    "editor.foreground": c.texto,
    "editorGroupHeader.tabsBackground": tokens.escuro["cinza-900"],
    "tab.activeBackground": c.fundo,
    "tab.activeForeground": c.texto,
    "titleBar.activeBackground": tokens.escuro["cinza-900"],
    "titleBar.activeForeground": c.texto,
    "terminal.background": c.fundo,
    "editor.selectionBackground": tokens.escuro["cinza-600"],
  },
  tokenColors: [
    regra(["comment", "punctuation.definition.comment"], c.comentario, "italic"),
    regra(["string", "string.quoted", "string.template", "punctuation.definition.string"], c.verde),
    regra(["constant.numeric", "constant.language", "constant.character"], c.amarelo),
    regra(["keyword", "storage", "storage.type", "storage.modifier", "entity.name.tag", "support.class.component"], c.rosa),
    regra(["punctuation.definition.tag"], c.roxo),
    regra(["entity.other.attribute-name", "support.type.property-name", "meta.object-literal.key", "variable.other.property", "meta.property-name"], c.azul),
    regra(["entity.name.function", "support.function", "variable.function"], c.coral),
  ],
};
