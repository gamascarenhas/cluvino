/* Conferência de tela de celular: nada mais largo que a tela e toda fileira numa linha só (seções 12 e 14). */
import { expect, type Page } from "@playwright/test";

export async function conferirTela(page: Page, nome: string, largura = 390) {
  await page.waitForLoadState("networkidle");
  const r = await page.evaluate(() => {
    const largura = document.documentElement.scrollWidth;
    // quebrou se algum item começa abaixo da metade da altura de outro (alturas diferentes, alinhadas ao centro, não contam)
    const quebradas = [...document.querySelectorAll<HTMLElement>(".cv-fileira, .linha")]
      .filter((el) => {
        const caixas = [...el.children].filter((c) => (c as HTMLElement).offsetParent !== null).map((c) => c.getBoundingClientRect());
        if (caixas.length < 2) return false;
        const topo = Math.min(...caixas.map((c) => c.top)), menor = Math.min(...caixas.map((c) => c.height));
        return caixas.some((c) => c.top - topo > menor / 2);
      })
      .map((el) => el.className);
    return { largura, quebradas };
  });
  expect(r.largura, `${nome}: largura`).toBeLessThanOrEqual(largura);
  expect(r.quebradas, `${nome}: fileiras quebradas`).toEqual([]);
}
