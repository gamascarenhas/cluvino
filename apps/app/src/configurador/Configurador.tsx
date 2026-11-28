/* =====================================================================
   Configurador: a página no seu site onde o cliente monta o Cluvino dele.

   Tudo o que ele escolhe vira uma ConfigSite. A prévia usa o mesmo widget que vai
   para o site dele, então o que ele vê aqui é exatamente o que vai aparecer lá.
   No fim ele copia o código de instalação ou baixa a configuração.
   ===================================================================== */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { HUMORES, Cluvino, listarChapeus, listarCores, listarFormas, type Humor } from "@cluvino/nucleo";
import {
  EVENTOS_PADRAO, NOME_CHAPEU, NOME_EVENTO, NOME_FORMA, NOME_HUMOR, PADRAO,
  compactar, mesclar, normalizar, reacoes, type ConfigParcial, type ConfigSite, type ReacaoEvento, type Tamanho,
} from "@cluvino/config";
import { montar, type Montado } from "@cluvino/widget/montar";

const GUARDADO = "cluvino:configurador";

/* No app, o configurador recebe a configuração do site, guarda o rascunho por site e avisa cada mudança. */
export interface PropsConfigurador {
  /** configuração de partida; sem ela, lê o rascunho guardado */
  inicial?: ConfigSite;
  /** chave do rascunho no localStorage */
  chaveRascunho?: string;
  aoMudar?: (c: ConfigSite) => void;
  /** substitui o título do topo (no app: nome, domínio e Salvar) */
  topo?: ReactNode;
  /** ID do site, para o código de instalação */
  idSite?: string;
}
const ler = (chave: string): ConfigSite => {
  try { return normalizar(JSON.parse(localStorage.getItem(chave) ?? "null")); } catch { return PADRAO; }
};

/* ---------- pecinhas de interface ---------- */

const Linha = ({ children }: { children: ReactNode }) => <div className="linha">{children}</div>;
const Campo = ({ titulo, children, dica }: { titulo?: string; children: ReactNode; dica?: string }) => (
  <div className="campo">
    {titulo && <span className="rotulo">{titulo}</span>}
    {children}
    {dica && <p className="dica">{dica}</p>}
  </div>
);
const Chip = ({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" className="chip" aria-pressed={ativo} onClick={onClick}>{children}</button>
);
const Interruptor = ({ titulo, ligado, mudar }: { titulo: string; ligado: boolean; mudar: (v: boolean) => void }) => (
  <div className="interruptor">
    <span>{titulo}</span>
    <button type="button" role="switch" aria-checked={ligado} aria-label={titulo} className="chave" onClick={() => mudar(!ligado)} />
  </div>
);
function Cores({ valor, mudar, padrao }: { valor: string | null; mudar: (c: string | null) => void; padrao?: boolean }) {
  return (
    <Linha>
      {padrao && <Chip ativo={!valor} onClick={() => mudar(null)}>Padrão</Chip>}
      {Object.entries(listarCores()).map(([nome, hex]) => (
        <button key={nome} type="button" className="cor" title={nome} aria-label={nome} aria-pressed={valor === nome}
          style={{ background: hex }} onClick={() => mudar(nome)} />
      ))}
      <label className="outra" title="Outra cor">
        <input type="color" aria-label="Outra cor" onChange={(e) => mudar(e.target.value)} />
      </label>
    </Linha>
  );
}

const DURACOES: [number, string][] = [[2000, "2 s"], [3000, "3 s"], [4500, "4,5 s"], [6000, "6 s"], [0, "Até o próximo evento"]];
const COCHILO: [number, string][] = [[0, "Nunca"], [30, "30 s"], [60, "1 min"], [120, "2 min"], [300, "5 min"]];
const DISTANCIAS: [number, string][] = [[12, "Colado"], [24, "Normal"], [40, "Afastado"]];
const TAMANHO_NOME: [Tamanho, string][] = [["pequeno", "Pequeno"], ["medio", "Médio"], ["grande", "Grande"]];

/* ---------- configurador ---------- */

export function Configurador({ inicial, chaveRascunho = GUARDADO, aoMudar, topo, idSite }: PropsConfigurador = {}) {
  const [config, setConfig] = useState<ConfigSite>(() => inicial ?? ler(chaveRascunho));
  const muda = (m: ConfigParcial) => setConfig((c) => mesclar(c, m));
  useEffect(() => {
    try { localStorage.setItem(chaveRascunho, JSON.stringify(config)); } catch { /* sem armazenamento, segue sem guardar */ }
    aoMudar?.(config);
  }, [config]);

  const { personagem: p, comportamento: c, posicao, clique } = config;

  /* ---------- prévia: o mesmo widget do site, dentro de uma tela de mentira ---------- */
  const [dispositivo, setDispositivo] = useState<"computador" | "celular">(() => (window.innerWidth < 900 ? "celular" : "computador"));
  const [aviso, setAviso] = useState<string | null>(null);
  const palco = useRef<HTMLDivElement>(null);
  const widget = useRef<Montado | null>(null);
  const configPrevia = useMemo(() => mesclar(config, { clique: { acao: "evento" } }), [config]);
  const textoClique = clique.acao === "link" ? `Abriria ${clique.link}` : clique.acao === "nada" ? "Não faz nada" : "Abriria o chat do seu site";
  const textoCliqueRef = useRef(textoClique);
  textoCliqueRef.current = textoClique;

  useEffect(() => {
    if (!palco.current) return;
    const w = montar(configPrevia, { container: palco.current, dispositivo, zIndex: 1 });
    widget.current = w;
    w.aoClicar(() => mostrarAviso(textoCliqueRef.current));
    return () => { w.remover(); widget.current = null; };
  }, [dispositivo]);
  useEffect(() => { widget.current?.substituir(configPrevia); }, [configPrevia]);

  const timerAviso = useRef<number | undefined>(undefined);
  const mostrarAviso = (t: string) => {
    setAviso(t);
    window.clearTimeout(timerAviso.current);
    timerAviso.current = window.setTimeout(() => setAviso(null), 1800);
  };
  const testar = (nome: string) => widget.current?.evento(nome);

  /* ---------- reações ---------- */
  const todas = reacoes(config);
  const mudarReacao = (nome: string, r: ReacaoEvento) => {
    const limpa: ReacaoEvento = { humor: r.humor };
    if (r.duracao) limpa.duracao = r.duracao;
    if (r.depois) { limpa.depois = r.depois; limpa.depoisPor = r.depoisPor || 4000; }
    const igual = JSON.stringify(limpa) === JSON.stringify(EVENTOS_PADRAO[nome]);
    setConfig((cfg) => {
      const eventos = { ...cfg.eventos };
      if (igual) delete eventos[nome]; else eventos[nome] = limpa;
      return normalizar({ ...cfg, eventos });
    });
  };

  /* ---------- código ---------- */
  const [aba, setAba] = useState<"conta" | "direto">("conta");
  const [copiado, setCopiado] = useState(false);
  const fila = `<script>window.cluvino=window.cluvino||function(){(cluvino.q=cluvino.q||[]).push(arguments)};</script>`;
  const compacta = JSON.stringify(compactar(config)).replace(/'/g, "\\u0027");
  const codigo = aba === "conta"
    ? `${fila}\n<script src="${__CDN__}/v1/cluvino.js" data-site="${idSite ?? "SEU_ID"}" async></script>`
    : `${fila}\n<script src="${__CDN__}/v1/cluvino.js"\n  data-config='${compacta}' async></script>`;
  const exemplo = `<!-- quando uma compra terminar -->\n<script>cluvino("evento", "compra");</script>\n\n<!-- abrir o seu chat quando clicarem no Cluvino -->\n<script>cluvino("aoClicar", () => abrirChat());</script>`;

  const copiar = async () => {
    try { await navigator.clipboard.writeText(`${codigo}\n\n${exemplo}`); } catch {
      const t = document.createElement("textarea");
      t.value = `${codigo}\n\n${exemplo}`;
      document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
    }
    setCopiado(true);
    window.setTimeout(() => setCopiado(false), 1600);
  };
  const baixar = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(config, null, 2)], { type: "application/json" }));
    a.download = "cluvino-config.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="app">
      <header className="topo">
        {topo ?? <><h1>Seu Cluvino</h1>
        <p>Monte, teste na prévia e copie o código para o seu site.</p></>}
      </header>

      <main className="controles">
        <section className="card">
          <h2>Personagem</h2>
          <Campo titulo="Formato">
            <Linha>
              {listarFormas().map((f) => (
                <button key={f} type="button" className="forma" aria-pressed={p.forma === f} onClick={() => muda({ personagem: { forma: f } })}>
                  <Cluvino forma={f} cor={p.cor} tamanho={52} />
                  {NOME_FORMA[f] ?? f}
                </button>
              ))}
            </Linha>
          </Campo>
          <Campo titulo="Cor">
            <Cores valor={p.cor} mudar={(cor) => cor && muda({ personagem: { cor } })} />
          </Campo>
        </section>

        <section className="card">
          <h2>Chapéu</h2>
          <Campo>
            <Linha>
              <Chip ativo={!p.chapeu} onClick={() => muda({ personagem: { chapeu: null } })}>Sem chapéu</Chip>
              {listarChapeus().map((h) => (
                <Chip key={h} ativo={p.chapeu === h} onClick={() => muda({ personagem: { chapeu: h } })}>{NOME_CHAPEU[h] ?? h}</Chip>
              ))}
            </Linha>
          </Campo>
          {p.chapeu && (
            <>
              <Campo titulo="Cor do chapéu"><Cores padrao valor={p.corChapeu} mudar={(v) => muda({ personagem: { corChapeu: v } })} /></Campo>
              <Campo titulo="Cor dos detalhes"><Cores padrao valor={p.corDetalheChapeu} mudar={(v) => muda({ personagem: { corDetalheChapeu: v } })} /></Campo>
            </>
          )}
        </section>

        <section className="card">
          <h2>Jeito</h2>
          <Campo titulo="Humor de sempre">
            <Linha>
              {HUMORES.map((h) => (
                <Chip key={h} ativo={c.humor === h} onClick={() => muda({ comportamento: { humor: h } })}>{NOME_HUMOR[h]}</Chip>
              ))}
            </Linha>
          </Campo>
          <Interruptor titulo="Olhos seguem o mouse" ligado={c.seguirMouse} mudar={(v) => muda({ comportamento: { seguirMouse: v } })} />
          <Interruptor titulo="Passear voando pela página" ligado={c.passear} mudar={(v) => muda({ comportamento: { passear: v } })} />
          {c.passear && (
            <Interruptor titulo="Passear também no celular" ligado={c.passearNoCelular} mudar={(v) => muda({ comportamento: { passearNoCelular: v } })} />
          )}
          <Campo titulo="Cochilar quando o visitante para">
            <Linha>
              {COCHILO.map(([s, nome]) => (
                <Chip key={s} ativo={c.cochilarApos === s} onClick={() => muda({ comportamento: { cochilarApos: s } })}>{nome}</Chip>
              ))}
            </Linha>
          </Campo>
        </section>

        <section className="card">
          <h2>Posição</h2>
          <Campo titulo="Canto">
            <Linha>
              <Chip ativo={posicao.lado === "esquerda"} onClick={() => muda({ posicao: { lado: "esquerda" } })}>Esquerda</Chip>
              <Chip ativo={posicao.lado === "direita"} onClick={() => muda({ posicao: { lado: "direita" } })}>Direita</Chip>
            </Linha>
          </Campo>
          <Campo titulo="Tamanho">
            <Linha>
              {TAMANHO_NOME.map(([t, nome]) => (
                <Chip key={t} ativo={posicao.tamanho === t} onClick={() => muda({ posicao: { tamanho: t } })}>{nome}</Chip>
              ))}
            </Linha>
          </Campo>
          <Campo titulo="Distância da borda">
            <Linha>
              {DISTANCIAS.map(([d, nome]) => (
                <Chip key={d} ativo={posicao.distancia === d} onClick={() => muda({ posicao: { distancia: d } })}>{nome}</Chip>
              ))}
            </Linha>
          </Campo>
        </section>

        <section className="card">
          <h2>Reações aos eventos do site</h2>
          <div className="reacoes">
            {Object.keys(EVENTOS_PADRAO).map((nome) => {
              const r = todas[nome];
              const opcoesDuracao = DURACOES.some(([d]) => d === (r.duracao ?? 0)) ? DURACOES : [...DURACOES, [r.duracao ?? 0, `${((r.duracao ?? 0) / 1000).toLocaleString("pt-BR")} s`] as [number, string]];
              return (
                <div key={nome} className="reacao">
                  <span className="nome" title={NOME_EVENTO[nome]}>{NOME_EVENTO[nome] ?? nome}</span>
                  <select aria-label={`Humor para ${NOME_EVENTO[nome]}`} value={r.humor} onChange={(e) => mudarReacao(nome, { ...r, humor: e.target.value as Humor })}>
                    {HUMORES.map((h) => <option key={h} value={h}>{NOME_HUMOR[h]}</option>)}
                  </select>
                  <select aria-label="Por quanto tempo" value={r.duracao ?? 0} onChange={(e) => mudarReacao(nome, { ...r, duracao: Number(e.target.value) })}>
                    {opcoesDuracao.map(([d, t]) => <option key={d} value={d}>{t}</option>)}
                  </select>
                  <select aria-label="Depois" value={r.depois ?? ""} onChange={(e) => mudarReacao(nome, { ...r, depois: (e.target.value || undefined) as Humor | undefined })}>
                    <option value="">Depois volta ao normal</option>
                    {HUMORES.map((h) => <option key={h} value={h}>Depois fica {NOME_HUMOR[h].toLowerCase()}</option>)}
                  </select>
                  <button type="button" className="botao secundario mini" onClick={() => testar(nome)}>Testar</button>
                </div>
              );
            })}
          </div>
          {Object.keys(config.eventos).length > 0 && (
            <p className="dica"><button type="button" className="botao secundario mini" onClick={() => muda({ eventos: Object.fromEntries(Object.keys(config.eventos).map((k) => [k, null])) })}>Voltar reações ao padrão</button></p>
          )}
        </section>

        <section className="card">
          <h2>Quando clicarem nele</h2>
          <Campo>
            <Linha>
              <Chip ativo={clique.acao === "evento"} onClick={() => muda({ clique: { acao: "evento" } })}>Abrir o chat do site</Chip>
              <Chip ativo={clique.acao === "link"} onClick={() => muda({ clique: { acao: "link", link: clique.link ?? "https://" } })}>Abrir um link</Chip>
              <Chip ativo={clique.acao === "nada"} onClick={() => muda({ clique: { acao: "nada" } })}>Nada</Chip>
            </Linha>
          </Campo>
          {clique.acao === "link" && <LinkCampo valor={clique.link} mudar={(link) => muda({ clique: { acao: "link", link } })} />}
        </section>
      </main>

      <aside className="lateral">
        <section className="card card-previa">
          <div className="previa-topo">
            <h2>Prévia</h2>
            <div className="abas" style={{ margin: 0 }}>
              <Chip ativo={dispositivo === "computador"} onClick={() => setDispositivo("computador")}>Computador</Chip>
              <Chip ativo={dispositivo === "celular"} onClick={() => setDispositivo("celular")}>Celular</Chip>
            </div>
          </div>
          <div className="palco">
            <div className={`previa ${dispositivo}`} ref={palco}>
              <div className="falso" aria-hidden="true">
                <div className="barra" />
                <i style={{ width: "60%" }} /><i style={{ width: "85%" }} /><i style={{ width: "40%" }} />
                <div className="bloco" />
                <i style={{ width: "70%" }} /><i style={{ width: "50%" }} />
              </div>
              {aviso && <div className="aviso">{aviso}</div>}
            </div>
          </div>
          <div className="linha" style={{ marginTop: 12 }}>
            <button type="button" className="botao secundario mini" onClick={() => testar("compra")}>Compra</button>
            <button type="button" className="botao secundario mini" onClick={() => testar("erro")}>Erro</button>
            <button type="button" className="botao secundario mini" onClick={() => testar("cupom")}>Cupom</button>
            <button type="button" className="botao secundario mini" onClick={() => testar("chamar")}>Chamar</button>
            <button type="button" className="botao secundario mini" onClick={() => void widget.current?.passear()}>Passear</button>
          </div>
        </section>

        <section className="card card-codigo">
          <h2>Código para o seu site</h2>
          <div className="abas">
            <Chip ativo={aba === "conta"} onClick={() => setAba("conta")}>Pelo ID do site</Chip>
            <Chip ativo={aba === "direto"} onClick={() => setAba("direto")}>Configuração no código</Chip>
          </div>
          <pre>{codigo}</pre>
          <pre>{exemplo}</pre>
          <div className="acoes">
            <button type="button" className="botao principal" onClick={() => void copiar()}>{copiado ? "Copiado" : "Copiar código"}</button>
            <button type="button" className="botao secundario" onClick={baixar}>Baixar configuração</button>
          </div>
          <p className="dica">
            {aba === "conta" ? (idSite ? "Cole antes de </body>. Salve antes: o site lê a configuração salva." : "Cole antes de </body>. O ID aparece depois de salvar.") : "Cole antes de </body>. Mudou algo aqui, copie de novo."}
          </p>
        </section>
      </aside>
    </div>
  );
}

/* link digitado: só vale quando é um endereço completo */
function LinkCampo({ valor, mudar }: { valor: string | null; mudar: (v: string) => void }) {
  const [texto, setTexto] = useState(valor ?? "https://");
  let valido = false;
  try { valido = new URL(texto).protocol === "https:"; } catch { valido = false; }
  return (
    <Campo dica={valido ? undefined : "Use o endereço completo, com https://"}>
      <input type="url" inputMode="url" value={texto} aria-label="Link" placeholder="https://seusite.com/contato"
        onChange={(e) => { setTexto(e.target.value); try { if (new URL(e.target.value).protocol === "https:") mudar(e.target.value); } catch { /* ainda digitando */ } }} />
    </Campo>
  );
}
