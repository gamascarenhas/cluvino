/* S6 e S11: o lint (que roda antes do build do widget) falha com eval, innerHTML, new Function e parecidos. */
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const raiz = new URL("../../..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const eslint = new ESLint({ cwd: raiz });
const erros = async (codigo: string, arquivo = "apps/widget/src/qualquer.ts") =>
  (await eslint.lintText(codigo, { filePath: `${raiz}/${arquivo}` }))[0].messages.filter((m) => m.severity === 2).length;

// o primeiro lintText carrega a configuração inteira (typescript-eslint); com a máquina ocupada passa de 5 s
describe("lint do widget", { timeout: 30_000 }, () => {
  it.each([
    ['eval("1");'],
    ['new Function("return 1");'],
    ['document.body.innerHTML = "<b>x</b>";'],
    ['document.body.outerHTML = "x";'],
    ['document.body.insertAdjacentHTML("beforeend", "<i>x</i>");'],
    ['document.write("<script></script>");'],
    ['setTimeout("alert(1)", 1);'],
    ['const a = <div dangerouslySetInnerHTML={{ __html: "x" }} />;'],
  ])("recusa %s", async (codigo) => {
    expect(await erros(codigo, codigo.includes("<div") ? "apps/widget/src/qualquer.tsx" : undefined)).toBeGreaterThan(0);
  });

  it("aceita textContent e createElement", async () => {
    expect(await erros('const p = document.createElement("p"); p.textContent = "oi"; document.body.append(p); setTimeout(() => p.remove(), 10);')).toBe(0);
  });

  it("vale também no núcleo, no config e no app", async () => {
    for (const a of ["packages/nucleo/src/x.ts", "packages/config/src/x.ts", "apps/app/src/x.ts"]) expect(await erros("eval('1');", a), a).toBeGreaterThan(0);
  });
});
