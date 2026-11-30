import { describe, expect, it } from "vitest";
import { trocador } from "../src/dominios.mjs";

const env = { URL_SITE: "https://cluvino.localhost", URL_APP: "https://app.cluvino.localhost", URL_DOCS: "https://docs.cluvino.localhost", URL_API: "https://api.cluvino.localhost", URL_CDN: "https://cdn.cluvino.localhost" };

describe("trocador de domínios", () => {
  const t = trocador(env);
  it("troca cada subdomínio pelo da sua aplicação", () => {
    expect(t("https://cdn.cluvino.com/v1/cluvino.js")).toBe("https://cdn.cluvino.localhost/v1/cluvino.js");
    expect(t("veja https://cluvino.com/privacidade/ e https://api.cluvino.com/v1")).toBe("veja https://cluvino.localhost/privacidade/ e https://api.cluvino.localhost/v1");
  });
  it("em produção não muda nada", () => {
    const p = trocador(Object.fromEntries(Object.entries(env).map(([k, v]) => [k, v.replace(".localhost", ".com")])));
    expect(p("script-src https://cdn.cluvino.com;")).toBe("script-src https://cdn.cluvino.com;");
  });
  it("não mexe em e-mail", () => {
    expect(t("privacidade@cluvino.com")).toBe("privacidade@cluvino.com");
  });
});
