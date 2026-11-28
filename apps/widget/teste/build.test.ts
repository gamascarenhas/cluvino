/* O build do widget (seções 11 e 14): falha acima do limite com gzip e passa abaixo dele. */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const widget = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const build = (extra: Record<string, string>) => {
  const saida = fs.mkdtempSync(path.join(os.tmpdir(), "widget-"));
  const r = spawnSync(process.execPath, ["scripts/build.mjs"], {
    cwd: widget, encoding: "utf8",
    env: { ...process.env, URL_API: "https://api.cluvino.com", URL_CDN: "https://cdn.cluvino.com", WIDGET_DIST: saida, ...extra },
  });
  return { ...r, saida };
};

describe("build do widget", () => {
  it("passa abaixo de 35 KB com gzip e gera as versões fixas com SHA-256", () => {
    const r = build({});
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toMatch(/com gzip, limite 35\.0 KB/);
    expect(fs.existsSync(path.join(r.saida, "v1/versao.json"))).toBe(true);
    expect(fs.readFileSync(path.join(r.saida, "SHA256SUMS"), "utf8")).toMatch(/^[0-9a-f]{64} {2}v1\/cluvino\.js$/m);
  }, 60_000);

  it("falha se passar do limite", () => {
    const r = build({ WIDGET_LIMITE_TESTE: "1024" });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/passou do limite/);
  }, 60_000);

  it("falha sem URL_API e URL_CDN", () => {
    const r = spawnSync(process.execPath, ["scripts/build.mjs"], { cwd: widget, encoding: "utf8", env: { PATH: process.env.PATH ?? "" } });
    expect(r.status).toBe(1);
  });
});
