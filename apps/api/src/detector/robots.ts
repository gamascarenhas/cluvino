/* robots.txt: o detector respeita o que o site pede (grupos "*" e "CluvinoDetector").
   Regras Allow e Disallow por prefixo, valendo a mais longa; "*" e "$" simples. */

export type Robots = (caminho: string) => boolean;

export function lerRobots(texto: string, agente = "cluvinodetector"): Robots {
  type Grupo = { agentes: string[]; regras: [boolean, string][] };
  const grupos: Grupo[] = [];
  let atual: Grupo | null = null;
  let ultimaFoiAgente = false;
  for (const bruta of texto.slice(0, 500_000).split(/\r?\n/)) {
    const linha = bruta.replace(/#.*/, "").trim();
    const i = linha.indexOf(":");
    if (i < 0) continue;
    const campo = linha.slice(0, i).trim().toLowerCase(), valor = linha.slice(i + 1).trim();
    if (campo === "user-agent") {
      if (!ultimaFoiAgente || !atual) { atual = { agentes: [], regras: [] }; grupos.push(atual); }
      atual.agentes.push(valor.toLowerCase());
      ultimaFoiAgente = true;
    } else if (atual && (campo === "allow" || campo === "disallow")) {
      ultimaFoiAgente = false;
      if (valor) atual.regras.push([campo === "allow", valor.slice(0, 500)]);
    } else ultimaFoiAgente = false;
  }
  const meu = grupos.filter((g) => g.agentes.some((a) => a !== "*" && agente.includes(a)));
  const regras = (meu.length ? meu : grupos.filter((g) => g.agentes.includes("*"))).flatMap((g) => g.regras);

  // prefixo com * e $ do robots.txt, comparado sem expressão regular montada com texto de fora
  const casa = (padrao: string, caminho: string): boolean => {
    const fim = padrao.endsWith("$");
    const partes = (fim ? padrao.slice(0, -1) : padrao).split("*");
    let pos = 0;
    for (let k = 0; k < partes.length; k++) {
      const p = partes[k];
      if (k === 0) { if (!caminho.startsWith(p)) return false; pos = p.length; continue; }
      const achou = caminho.indexOf(p, pos);
      if (achou < 0) return false;
      pos = achou + p.length;
    }
    return !fim || pos === caminho.length || partes[partes.length - 1] === "";
  };

  return (caminho) => {
    let melhor: [boolean, number] = [true, -1];
    for (const [permite, padrao] of regras) {
      if (casa(padrao, caminho) && padrao.length > melhor[1]) melhor = [permite, padrao.length];
    }
    return melhor[0];
  };
}
