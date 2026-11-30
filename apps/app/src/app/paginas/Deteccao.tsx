/* Detecção: como o Cluvino percebe o que acontece no site do cliente (seção 9).
   Camada 1 (dataLayer) com o mapeamento editável, camada 2 (regras sem código), e a explicação das camadas 3 e 4. */
import { useState, type ReactElement } from "react";
import {
  EVENTOS_PADRAO, MAX_REGRAS, NOME_EVENTO, SO_CHAMAR, normalizar, normalizarDeteccao, reacoes,
  type Deteccao as TipoDeteccao, type Gatilho, type Limite, type Regra,
} from "@cluvino/config";
import { BlocoCodigo } from "@cluvino/ui";
import { api, type Site } from "../api";
import { Aviso, Cartao, useEnvio } from "../pecas";

type TipoForm = "endereco-contem" | "endereco-igual" | "clique-texto" | "clique-seletor" | "aparece" | "tempo" | "rolagem";
const TIPOS: [TipoForm, string][] = [
  ["endereco-contem", "Endereço contém"], ["endereco-igual", "Endereço é igual a"], ["clique-texto", "Clique em botão com o texto"],
  ["clique-seletor", "Clique no elemento"], ["aparece", "Elemento aparece"], ["tempo", "Tempo na página"], ["rolagem", "Rolagem até o fim"],
];
const DICA: Partial<Record<TipoForm, string>> = {
  "endereco-contem": "/obrigado", "endereco-igual": "/checkout/sucesso", "clique-texto": "Comprar",
  "clique-seletor": ".botao-comprar", aparece: ".mensagem-erro",
};
const SEGUNDOS = [5, 10, 20, 30, 60, 120];
const LIMITES: [Limite, string][] = [["pagina", "Uma vez por página"], ["visita", "Uma vez por visita"], ["sempre", "Sempre"]];
const NOMES_DATALAYER: Record<string, string> = {
  purchase: "Compra (purchase)", add_to_cart: "Carrinho (add_to_cart)", begin_checkout: "Início do pagamento (begin_checkout)",
  view_search_results: "Busca sem resultado (view_search_results)", sign_up: "Cadastro (sign_up)", generate_lead: "Contato (generate_lead)",
  exception: "Erro (exception)",
};

function descrever(r: Regra): string {
  const g = r.gatilho;
  const quando = g.tipo === "endereco" ? `Endereço ${g.modo === "igual" ? "igual a" : "contém"} "${g.valor}"`
    : g.tipo === "clique" ? (g.texto ? `Clique em "${g.texto}"` : `Clique em ${g.seletor}`)
    : g.tipo === "aparece" ? `Aparece ${g.seletor}`
    : g.tipo === "tempo" ? `${g.segundos} s na página` : "Rolagem até o fim";
  return `${quando} → ${NOME_EVENTO[r.evento] ?? r.evento}`;
}

function montarGatilho(tipo: TipoForm, valor: string, segundos: number): Gatilho {
  switch (tipo) {
    case "endereco-contem": return { tipo: "endereco", modo: "contem", valor };
    case "endereco-igual": return { tipo: "endereco", modo: "igual", valor };
    case "clique-texto": return { tipo: "clique", texto: valor, seletor: null };
    case "clique-seletor": return { tipo: "clique", seletor: valor, texto: null };
    case "aparece": return { tipo: "aparece", seletor: valor };
    case "tempo": return { tipo: "tempo", segundos };
    case "rolagem": return { tipo: "rolagem" };
  }
}

export function Deteccao({ site, abas, aoSalvar }: { site: Site; abas: ReactElement; aoSalvar: (s: Site) => void }) {
  const [d, setD] = useState<TipoDeteccao>(site.config.deteccao);
  const [mudou, setMudou] = useState(false);
  const eventos = Object.keys(reacoes(site.config));
  const muda = (novo: TipoDeteccao) => { setD(normalizarDeteccao(novo, eventos)); setMudou(true); };
  const { enviando, erro, setErro, enviar } = useEnvio();
  const [salvo, setSalvo] = useState(false);

  const [tipo, setTipo] = useState<TipoForm>("endereco-contem");
  const [valor, setValor] = useState("");
  const [segundos, setSegundos] = useState(30);
  const soChamar = (SO_CHAMAR as readonly string[]).includes(montarGatilho(tipo, "x", 1).tipo);
  const [evento, setEvento] = useState("compra");
  const [limite, setLimite] = useState<Limite>("pagina");

  const adicionar = () => {
    const nova = { id: `r${Date.now().toString(36)}`, gatilho: montarGatilho(tipo, valor.trim(), segundos), evento: soChamar ? "chamar" : evento, limite };
    const antes = d.regras.length;
    const depois = normalizarDeteccao({ ...d, regras: [...d.regras, nova] }, eventos);
    if (depois.regras.length === antes) { setErro("Regra inválida. Confira o texto ou o seletor."); return; }
    setErro(null);
    setD(depois);
    setMudou(true);
    setValor("");
  };

  const salvar = enviar(async () => {
    const s = await api<Site>("PUT", `/sites/${site.id}`, { config: normalizar({ ...site.config, deteccao: d }) });
    aoSalvar(s);
    setD(s.config.deteccao);
    setMudou(false);
    setSalvo(true);
  });

  return (
    <main className="pagina">
      {abas}
      <div className="titulo-pagina">
        <h1>Detecção</h1>
      </div>
      <p className="dica-linha">O Cluvino percebe compras, carrinho e erros sozinho, no navegador do visitante. Nada é enviado para lugar nenhum.</p>

      <Assistente site={site} aoAprovar={(r) => {
        const depois = normalizarDeteccao({ ...d, regras: [...d.regras, r] }, eventos);
        if (depois.regras.length > d.regras.length) { setD(depois); setMudou(true); }
      }} />

      <Cartao titulo="Eventos do Google (dataLayer)">
        <div className="interruptor">
          <span>Ler os eventos de e-commerce do Google Analytics e do Tag Manager</span>
          <button type="button" role="switch" aria-checked={d.dataLayer} aria-label="Ler a dataLayer" className="chave" onClick={() => muda({ ...d, dataLayer: !d.dataLayer })} />
        </div>
        {d.dataLayer && (
          <ul className="lista-simples">
            {Object.keys(d.mapa).map((nome) => (
              <li key={nome}>
                <span>{NOMES_DATALAYER[nome] ?? nome}</span>
                <select aria-label={`Reação para ${nome}`} value={d.mapa[nome] ?? ""} onChange={(e) => muda({ ...d, mapa: { ...d.mapa, [nome]: e.target.value || null } })}>
                  <option value="">Não usar</option>
                  {eventos.map((ev) => <option key={ev} value={ev}>{NOME_EVENTO[ev] ?? ev}</option>)}
                </select>
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <Cartao titulo="Regras sem código">
        {d.regras.length === 0 && <p className="dica-linha">Nenhuma regra ainda.</p>}
        <ul className="lista-simples">
          {d.regras.map((r) => (
            <li key={r.id}>
              <span>{descrever(r)}<small>{LIMITES.find(([l]) => l === r.limite)?.[1]}</small></span>
              <button className="cv-chip" onClick={() => muda({ ...d, regras: d.regras.filter((x) => x.id !== r.id) })}>Tirar</button>
            </li>
          ))}
        </ul>
        {d.regras.length < MAX_REGRAS && (
          <div className="form-app nova-regra">
            <label className="campo-form"><span>Quando</span>
              <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoForm)}>
                {TIPOS.map(([t, nome]) => <option key={t} value={t}>{nome}</option>)}
              </select>
            </label>
            {tipo === "tempo" ? (
              <div className="cv-fileira" role="group" aria-label="Segundos">
                {SEGUNDOS.map((s) => <button key={s} type="button" className="cv-chip" aria-pressed={segundos === s} onClick={() => setSegundos(s)}>{s} s</button>)}
              </div>
            ) : tipo !== "rolagem" && (
              <label className="campo-form"><span>{tipo.startsWith("endereco") ? "Endereço" : tipo === "clique-texto" ? "Texto do botão" : "Seletor CSS"}</span>
                <input value={valor} maxLength={200} placeholder={DICA[tipo]} onChange={(e) => setValor(e.target.value)} />
              </label>
            )}
            <label className="campo-form"><span>O Cluvino reage como</span>
              <select value={soChamar ? "chamar" : evento} disabled={soChamar} onChange={(e) => setEvento(e.target.value)}>
                {(soChamar ? ["chamar"] : Object.keys(EVENTOS_PADRAO).concat(eventos.filter((x) => !(x in EVENTOS_PADRAO)))).map((ev) =>
                  <option key={ev} value={ev}>{NOME_EVENTO[ev] ?? ev}</option>)}
              </select>
            </label>
            <label className="campo-form"><span>Quantas vezes</span>
              <select value={limite} onChange={(e) => setLimite(e.target.value as Limite)}>
                {LIMITES.map(([l, nome]) => <option key={l} value={l}>{nome}</option>)}
              </select>
            </label>
            <div className="cv-fileira"><button type="button" className="cv-botao cv-secundario" onClick={adicionar}>Adicionar regra</button></div>
          </div>
        )}
      </Cartao>

      <Cartao titulo="Marcar direto no HTML">
        <p className="dica-linha">Sem JavaScript: um atributo no botão ou na mensagem.</p>
        <BlocoCodigo codigo={`<button data-cluvino-evento="compra">Finalizar</button>\n<div data-cluvino-ao-aparecer="erro">Cartão recusado</div>`} />
        <p className="dica-linha">Ou pelo código: cluvino("evento", "compra").</p>
      </Cartao>

      <Cartao titulo="Conferir no seu site">
        <p className="dica-linha">Abra o site com #cluvino-teste no fim do endereço: um painel mostra o que foi detectado. Só você vê.</p>
        {site.dominio && <p className="dica-linha"><a href={`https://${site.dominio}/#cluvino-teste`} target="_blank" rel="noopener noreferrer">{`https://${site.dominio}/#cluvino-teste`}</a></p>}
      </Cartao>

      <div className="cv-fileira salvar-linha">
        <button className="cv-botao" onClick={() => void salvar()} disabled={enviando || !mudou}>{enviando ? "Salvando…" : "Salvar detecção"}</button>
        {mudou ? <span className="nao-salvo">Mudanças não salvas</span> : salvo && <span className="salvo">Salvo</span>}
      </div>
      <Aviso tipo="erro">{erro}</Aviso>
    </main>
  );
}

interface Sugestao { id: string; explicacao: string; regra: Regra; pagina: string }
interface Resultado { sugestoes: Sugestao[]; plataforma: string | null; dataLayer: boolean; paginas: number; ia: string | null; avisos: string[] }

/** Detectar automaticamente: a API visita o site e sugere regras. Nada é aplicado sem aprovar uma por uma.
    As explicações aparecem como texto puro: o React escapa tudo, nunca vira HTML (S5). */
function Assistente({ site, aoAprovar }: { site: Site; aoAprovar: (r: Regra) => void }) {
  const [r, setR] = useState<Resultado | null>(null);
  const [feitas, setFeitas] = useState<Record<string, "aprovada" | "ignorada">>({});
  const { enviando, erro, enviar } = useEnvio();
  const detectar = enviar(async () => { setFeitas({}); setR(await api<Resultado>("POST", `/sites/${site.id}/detectar`)); });
  return (
    <Cartao titulo="Detectar automaticamente">
      <p className="dica-linha">{site.dominio ? `Visitamos algumas páginas públicas de ${site.dominio} e sugerimos regras.` : "Cadastre o domínio na aba Aparência para detectar."}</p>
      <div className="cv-fileira">
        <button className="cv-botao" onClick={() => void detectar()} disabled={enviando || !site.dominio}>{enviando ? "Visitando o site…" : "Detectar automaticamente"}</button>
      </div>
      <Aviso tipo="erro">{erro}</Aviso>
      {r && (
        <>
          <p className="dica-linha">
            {`${r.paginas} página${r.paginas === 1 ? "" : "s"} visitada${r.paginas === 1 ? "" : "s"}.`}
            {r.plataforma ? ` Plataforma: ${r.plataforma}.` : ""}
            {r.dataLayer ? " A loja já usa o dataLayer do Google: compras e carrinho já são detectados." : ""}
          </p>
          {r.avisos.map((a) => <Aviso key={a}>{a}</Aviso>)}
          {r.sugestoes.length === 0 && <p className="dica-linha">Não achamos nada para sugerir. Monte as regras abaixo.</p>}
          <ul className="lista-simples sugestoes">
            {r.sugestoes.map((s) => (
              <li key={s.id}>
                <span>{s.explicacao}<small>{s.pagina}</small></span>
                {feitas[s.id] ? <small>{feitas[s.id] === "aprovada" ? "Aprovada" : "Ignorada"}</small> : (
                  <span className="cv-fileira">
                    <button className="cv-chip" onClick={() => { aoAprovar(s.regra); setFeitas({ ...feitas, [s.id]: "aprovada" }); }}>Aprovar</button>
                    <button className="cv-chip" onClick={() => setFeitas({ ...feitas, [s.id]: "ignorada" })}>Ignorar</button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </Cartao>
  );
}
