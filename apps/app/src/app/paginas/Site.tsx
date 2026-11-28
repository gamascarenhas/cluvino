/* Um site: Aparência (o configurador do zip, com nome, domínio e Salvar) e Instalar. */
import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { normalizar, type ConfigSite } from "@cluvino/config";
import { Configurador } from "../../configurador/Configurador";
import { api, dataHora, ErroApi, type Site as TipoSite } from "../api";
import { Aviso, Cartao, useEnvio } from "../pecas";
import { Deteccao } from "./Deteccao";
import { Link } from "../rotas";

const chaveRascunho = (id: string) => `cluvino:rascunho:${id}`;
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function Site({ id, aba }: { id: string; aba: "aparencia" | "deteccao" | "instalar" }) {
  const [site, setSite] = useState<TipoSite | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => {
    api<TipoSite>("GET", `/sites/${id}`).then(setSite).catch((e) => setErro(e instanceof ErroApi ? e.message : "Não foi possível abrir o site."));
  }, [id]);

  const abas = (
    <nav className="cv-fileira abas-site" aria-label="Partes do site">
      <Link href={`/sites/${id}`} className="cv-chip" aria-current={aba === "aparencia" ? "page" : undefined}>Aparência</Link>
      <Link href={`/sites/${id}/deteccao`} className="cv-chip" aria-current={aba === "deteccao" ? "page" : undefined}>Detecção</Link>
      <Link href={`/sites/${id}/instalar`} className="cv-chip" aria-current={aba === "instalar" ? "page" : undefined}>Instalar</Link>
    </nav>
  );
  if (erro) return <main className="pagina"><Aviso tipo="erro">{erro}</Aviso><Link href="/">Voltar para meus sites</Link></main>;
  if (!site) return <main className="pagina"><p className="vazio">Carregando…</p></main>;
  if (aba === "deteccao") return <Deteccao site={site} abas={abas} aoSalvar={setSite} />;
  return aba === "aparencia" ? <Aparencia site={site} abas={abas} aoSalvar={setSite} /> : <Instalar site={site} abas={abas} />;
}

function Aparencia({ site, abas, aoSalvar }: { site: TipoSite; abas: ReactElement; aoSalvar: (s: TipoSite) => void }) {
  /* Rascunho no localStorage: se ele difere do salvo, o configurador abre com ele e o aviso aparece. */
  const inicial = useMemo<ConfigSite>(() => {
    try {
      const r = localStorage.getItem(chaveRascunho(site.id));
      return r ? normalizar(JSON.parse(r)) : site.config;
    } catch { return site.config; }
  }, [site.id]);
  const [nome, setNome] = useState(site.nome);
  const [dominio, setDominio] = useState(site.dominio ?? "");
  const config = useRef<ConfigSite>(inicial);
  const [mudou, setMudou] = useState(!igual(inicial, site.config));
  const [salvoEm, setSalvoEm] = useState<string | null>(null);
  const { enviando, erro, enviar } = useEnvio();
  const salvo = useRef(site);

  /* a aparência não mexe na detecção: ela vem sempre da versão salva (a aba Detecção cuida dela) */
  const comDeteccaoSalva = (c: ConfigSite): ConfigSite => ({ ...c, deteccao: salvo.current.config.deteccao });
  const conferir = () => setMudou(!igual(comDeteccaoSalva(config.current), salvo.current.config) || nome !== salvo.current.nome || dominio !== (salvo.current.dominio ?? ""));
  useEffect(conferir, [nome, dominio]);

  const salvar = enviar(async () => {
    const s = await api<TipoSite>("PUT", `/sites/${site.id}`, { nome, dominio, config: comDeteccaoSalva(config.current) });
    salvo.current = s;
    aoSalvar(s);
    setDominio(s.dominio ?? "");
    try { localStorage.removeItem(chaveRascunho(site.id)); } catch { /* sem armazenamento */ }
    setMudou(false);
    setSalvoEm(dataHora(new Date().toISOString()));
  });

  // avisa antes de fechar a aba com mudança não salva
  useEffect(() => {
    if (!mudou) return;
    const segurar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", segurar);
    return () => window.removeEventListener("beforeunload", segurar);
  }, [mudou]);

  const topo = (
    <form className="topo-site" onSubmit={salvar}>
      {abas}
      <div className="campos-topo">
        <label className="campo-form"><span>Nome</span><input value={nome} maxLength={80} required onChange={(e) => setNome(e.target.value)} /></label>
        <label className="campo-form"><span>Domínio</span><input value={dominio} placeholder="minhaloja.com.br" inputMode="url" onChange={(e) => setDominio(e.target.value)} /></label>
      </div>
      <div className="cv-fileira salvar-linha">
        <button className="cv-botao" disabled={enviando || !mudou}>{enviando ? "Salvando…" : "Salvar"}</button>
        {mudou ? <span className="nao-salvo">Mudanças não salvas</span> : salvoEm && <span className="salvo">Salvo às {salvoEm.split(" ")[1] ?? salvoEm}</span>}
      </div>
      <Aviso tipo="erro">{erro}</Aviso>
    </form>
  );

  return (
    <Configurador
      key={site.id}
      inicial={inicial}
      chaveRascunho={chaveRascunho(site.id)}
      idSite={site.id}
      topo={topo}
      aoMudar={(c) => { config.current = c; conferir(); }}
    />
  );
}

const PLATAFORMAS: [string, string][] = [
  ["HTML", "Cole o código antes de </body> em todas as páginas."],
  ["WordPress", "Cole no rodapé do tema, ou use o plugin do Cluvino com o ID do site."],
  ["WooCommerce", "Use o plugin do Cluvino: ele já avisa compras e carrinho sozinho."],
  ["Shopify", "Loja virtual > Temas > Editar código > theme.liquid, antes de </body>."],
  ["Nuvemshop", "Configurações > Códigos externos, no campo de scripts do rodapé."],
  ["Wix", "Configurações > Código personalizado, em todas as páginas, no fim do body."],
  ["Google Tag Manager", "Nova tag HTML personalizado, acionada em todas as páginas."],
];

function Instalar({ site, abas }: { site: TipoSite; abas: ReactElement }) {
  const codigo = `<script>window.cluvino=window.cluvino||function(){(cluvino.q=cluvino.q||[]).push(arguments)};</script>\n<script src="${__CDN__}/v1/cluvino.js" data-site="${site.id}" async></script>`;
  const [copiado, setCopiado] = useState(false);
  const [plataforma, setPlataforma] = useState(PLATAFORMAS[0][0]);
  const [estado, setEstado] = useState<{ instalado: boolean; vistoEm: string | null } | null>(null);
  const { enviando, erro, enviar } = useEnvio();
  const verificar = enviar(async () => setEstado(await api("GET", `/sites/${site.id}/instalacao`)));
  const copiar = async () => {
    try { await navigator.clipboard.writeText(codigo); setCopiado(true); setTimeout(() => setCopiado(false), 1600); } catch { /* sem permissão */ }
  };

  return (
    <main className="pagina">
      {abas}
      <h1>Instalar em {site.nome}</h1>
      <Cartao titulo="Código do seu site">
        <pre className="codigo">{codigo}</pre>
        <div className="cv-fileira">
          <button className="cv-botao" onClick={() => void copiar()}>{copiado ? "Copiado" : "Copiar código"}</button>
        </div>
        <p className="dica-linha">Cole antes de &lt;/body&gt;, em todas as páginas.</p>
      </Cartao>

      <VersaoFixa id={site.id} />

      <Cartao titulo="Passo a passo por plataforma">
        <div className="cv-fileira" role="tablist">
          {PLATAFORMAS.map(([p]) => (
            <button key={p} role="tab" className="cv-chip" aria-pressed={plataforma === p} aria-selected={plataforma === p} onClick={() => setPlataforma(p)}>{p}</button>
          ))}
        </div>
        <p className="dica-linha">{PLATAFORMAS.find(([p]) => p === plataforma)?.[1]}</p>
        <p className="dica-linha"><a href={`${__DOCS__}/instalacao/`} target="_blank" rel="noopener noreferrer">Guia completo na documentação</a></p>
      </Cartao>

      <Cartao titulo="Já está aparecendo?">
        <p className="dica-linha">{site.dominio ? `Conferimos se o Cluvino já carregou em ${site.dominio}.` : "Cadastre o domínio na aba Aparência para conferirmos."}</p>
        <div className="cv-fileira">
          <button className="cv-botao cv-secundario" onClick={() => void verificar()} disabled={enviando || !site.dominio}>Verificar instalação</button>
        </div>
        {estado && (
          <Aviso tipo={estado.instalado ? "ok" : "info"}>
            {estado.instalado ? `Instalado. Visto pela última vez em ${dataHora(estado.vistoEm!)}.` : "Ainda não vimos o Cluvino no seu site."}
          </Aviso>
        )}
        <Aviso tipo="erro">{erro}</Aviso>
        <p className="dica-linha">A confirmação pode levar alguns minutos: a configuração fica em cache por até 5 minutos.</p>
      </Cartao>
    </main>
  );
}

/** Para quem quiser: o código com a versão fixa e o atributo integrity (Subresource Integrity).
    O navegador recusa o arquivo se ele for alterado no CDN. Em troca, a versão não se atualiza sozinha (S6). */
function VersaoFixa({ id }: { id: string }) {
  const [info, setInfo] = useState<{ versao: string; arquivo: string; integrity: string } | null>(null);
  const [aberto, setAberto] = useState(false);
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    if (!aberto || info) return;
    fetch(`${__CDN__}/v1/versao.json`, { credentials: "omit" }).then((r) => (r.ok ? r.json() : null)).then(setInfo).catch(() => undefined);
  }, [aberto]);
  const codigo = info
    ? `<script>window.cluvino=window.cluvino||function(){(cluvino.q=cluvino.q||[]).push(arguments)};</script>\n<script src="${__CDN__}${info.arquivo}" integrity="${info.integrity}" crossorigin="anonymous" data-site="${id}" async></script>`
    : "";
  return (
    <Cartao titulo="Versão fixa, com integrity">
      <p className="dica-linha">Mais seguro, mas não recebe correções sozinho: a cada versão nova, troque o código.</p>
      {!aberto ? (
        <div className="cv-fileira"><button className="cv-botao cv-secundario" onClick={() => setAberto(true)}>Mostrar o código com versão fixa</button></div>
      ) : info ? (
        <>
          <pre className="codigo">{codigo}</pre>
          <div className="cv-fileira">
            <button className="cv-botao" onClick={() => void navigator.clipboard.writeText(codigo).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 1600); }, () => undefined)}>{copiado ? "Copiado" : "Copiar"}</button>
          </div>
          <p className="dica-linha">Versão {info.versao}.</p>
        </>
      ) : <p className="dica-linha">Buscando a versão atual…</p>}
    </Cartao>
  );
}
