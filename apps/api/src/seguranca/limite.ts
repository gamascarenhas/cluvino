/* Limites de tentativas e de requisições, guardados em memória.
   POR QUE em memória: o alvo é uma VPS com uma instância da API. Com mais de uma instância, cada uma contaria
   sozinha e o limite real seria multiplicado; aí os contadores precisam ir para um lugar comum (Postgres ou Redis). */

interface Registro { falhas: number; bloqueadoAte: number; ultima: number }

/** Tentativas (login, 2FA, recuperação): a partir de `livres` falhas, bloqueio crescente (2^n segundos), com teto.
    POR QUE temporário e nunca permanente: um atacante não consegue trancar a conta dos outros para sempre. */
export class Tentativas {
  private mapa = new Map<string, Registro>();
  constructor(private livres = 5, private esperaMaxMs = 15 * 60_000, private esqueceMs = 60 * 60_000) {}

  /** milissegundos que ainda faltam de bloqueio, ou 0 */
  espera(chave: string): number {
    const r = this.mapa.get(chave);
    return r ? Math.max(0, r.bloqueadoAte - Date.now()) : 0;
  }

  falhou(chave: string) {
    const agora = Date.now();
    const r = this.mapa.get(chave);
    const falhas = r && agora - r.ultima < this.esqueceMs ? r.falhas + 1 : 1;
    const acima = falhas - this.livres + 1;
    const bloqueadoAte = acima > 0 ? agora + Math.min(this.esperaMaxMs, 1000 * 2 ** acima) : 0;
    this.mapa.set(chave, { falhas, bloqueadoAte, ultima: agora });
  }

  acertou(chave: string) { this.mapa.delete(chave); }

  limpar() {
    const agora = Date.now();
    for (const [k, r] of this.mapa) if (agora - r.ultima > this.esqueceMs && r.bloqueadoAte < agora) this.mapa.delete(k);
  }
}

/** Requisições por minuto por chave (janela fixa). */
export class Taxa {
  private mapa = new Map<string, { inicio: number; n: number }>();
  constructor(private porMinuto: number) {}

  /** true se ainda cabe */
  permitir(chave: string): boolean {
    const agora = Date.now();
    const r = this.mapa.get(chave);
    if (!r || agora - r.inicio >= 60_000) { this.mapa.set(chave, { inicio: agora, n: 1 }); return true; }
    r.n++;
    return r.n <= this.porMinuto;
  }

  limpar() {
    const agora = Date.now();
    for (const [k, r] of this.mapa) if (agora - r.inicio >= 60_000) this.mapa.delete(k);
  }
}
