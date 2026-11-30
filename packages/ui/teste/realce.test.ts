import { describe, expect, it } from "vitest";
import { realcar } from "../codigo/realce";

const tipos = (c: string) => realcar(c).filter((t) => t.tipo !== "texto").map((t) => `${t.tipo}:${t.texto}`);

describe("realcar", () => {
  it("HTML com atributos e URL", () => {
    expect(tipos(`<script src="https://cdn.x/v1.js" async></script>`)).toEqual([
      "sinal:<", "tag:script", "atributo:src", `string:"https://cdn.x/v1.js"`, "palavra:async", "sinal:></", "tag:script", "sinal:>",
    ]);
  });
  it("JSON: chave, string, número e constante", () => {
    expect(tipos(`{ "versao": 1, "cor": "coral", "chapeu": null }`)).toEqual([
      `chave:"versao"`, "numero:1", `chave:"cor"`, `string:"coral"`, `chave:"chapeu"`, "numero:null",
    ]);
  });
  it("JS: chamada, seta e comentário", () => {
    expect(tipos(`// ao clicar\ncluvino("aoClicar", () => abrir());`)).toEqual([
      "comentario:// ao clicar", "funcao:cluvino", `string:"aoClicar"`, "funcao:abrir",
    ]);
  });
  it("junta tudo de volta sem perder nada", () => {
    const c = `<script>window.cluvino=window.cluvino||function(){(cluvino.q=cluvino.q||[]).push(arguments)};</script>`;
    expect(realcar(c).map((t) => t.texto).join("")).toBe(c);
  });
});
