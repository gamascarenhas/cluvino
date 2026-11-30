/* Conta: dados, senha, segundo fator, sessões ativas, atividade, baixar dados e apagar a conta. */
import { useEffect, useState } from "react";
import { api, dataHora, type Eu } from "../api";
import { Aviso, Campo, Cartao, useEnvio } from "../pecas";
import { ir } from "../rotas";

const ACOES: Record<string, string> = {
  login: "Entrou", falha_login: "Tentativa de entrar com senha errada", sair: "Saiu", conta_criada: "Conta criada",
  email_verificado: "E-mail confirmado", email_trocado: "E-mail trocado", senha_trocada: "Senha trocada",
  recuperacao_pedida: "Pediu link de senha nova", recuperacao_feita: "Criou senha nova pelo link",
  "2fa_ligado": "Ligou o segundo fator", "2fa_desligado": "Desligou o segundo fator",
  "2fa_codigo_recuperacao": "Entrou com código de recuperação", sessao_encerrada: "Encerrou uma sessão",
  site_criado: "Criou um site", site_apagado: "Apagou um site", dados_baixados: "Baixou os dados da conta",
  deteccao: "Rodou o assistente de detecção",
};

export function Conta({ eu, recarregar }: { eu: Eu; recarregar: () => Promise<void> }) {
  return (
    <main className="pagina">
      <h1>Conta</h1>
      {!eu.emailVerificado && <ConfirmarEmail />}
      <Dados eu={eu} recarregar={recarregar} />
      <TrocarSenha />
      <SegundoFator eu={eu} recarregar={recarregar} />
      <Sessoes />
      <Atividade />
      <Cartao titulo="Seus dados">
        <p className="dica-linha">Baixe tudo o que guardamos sobre você, em JSON.</p>
        <div className="cv-fileira"><a className="cv-botao cv-secundario" href="/api/eu/dados" download>Baixar meus dados</a></div>
      </Cartao>
      <ApagarConta />
    </main>
  );
}

function ConfirmarEmail() {
  const [feito, setFeito] = useState<string | null>(null);
  const { enviando, erro, enviar } = useEnvio();
  return (
    <Cartao>
      <Aviso tipo="info">Confirme seu e-mail para o Cluvino aparecer nos seus sites.</Aviso>
      <div className="cv-fileira">
        <button className="cv-botao cv-secundario" disabled={enviando || !!feito}
          onClick={() => void enviar(async () => setFeito((await api<{ mensagem: string }>("POST", "/contas/reenviar-verificacao")).mensagem))()}>
          Mandar o link de novo
        </button>
      </div>
      <Aviso tipo="ok">{feito}</Aviso>
      <Aviso tipo="erro">{erro}</Aviso>
    </Cartao>
  );
}

function Dados({ eu, recarregar }: { eu: Eu; recarregar: () => Promise<void> }) {
  const [nome, setNome] = useState(eu.nome);
  const [email, setEmail] = useState(eu.email);
  const [senhaAtual, setSenhaAtual] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const { enviando, erro, enviar } = useEnvio();
  const trocaEmail = email.trim().toLowerCase() !== eu.email;
  const salvar = enviar(async () => {
    const r = await api<{ mensagem: string }>("PUT", "/eu", trocaEmail ? { nome, email, senhaAtual } : { nome });
    setMsg(r.mensagem);
    setSenhaAtual("");
    await recarregar();
  });
  return (
    <Cartao titulo="Seus dados">
      <form onSubmit={salvar} className="form-app">
        <Campo rotulo="Nome" required maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
        <Campo rotulo="E-mail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        {trocaEmail && <Campo rotulo="Senha atual" type="password" autoComplete="current-password" required dica="Para trocar o e-mail, confirme a senha." value={senhaAtual} onChange={(e) => setSenhaAtual(e.target.value)} />}
        <Aviso tipo="ok">{msg}</Aviso>
        <Aviso tipo="erro">{erro}</Aviso>
        <div className="cv-fileira"><button className="cv-botao" disabled={enviando}>Salvar</button></div>
      </form>
    </Cartao>
  );
}

function TrocarSenha() {
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const { enviando, erro, enviar } = useEnvio();
  const salvar = enviar(async () => {
    setMsg((await api<{ mensagem: string }>("PUT", "/eu/senha", { senhaAtual, novaSenha })).mensagem);
    setSenhaAtual(""); setNovaSenha("");
  });
  return (
    <Cartao titulo="Senha">
      <form onSubmit={salvar} className="form-app">
        <Campo rotulo="Senha atual" type="password" autoComplete="current-password" required value={senhaAtual} onChange={(e) => setSenhaAtual(e.target.value)} />
        <Campo rotulo="Senha nova" type="password" autoComplete="new-password" required minLength={12} maxLength={128} dica="Pelo menos 12 caracteres." value={novaSenha} onChange={(e) => setNovaSenha(e.target.value)} />
        <Aviso tipo="ok">{msg}</Aviso>
        <Aviso tipo="erro">{erro}</Aviso>
        <div className="cv-fileira"><button className="cv-botao" disabled={enviando}>Trocar senha</button></div>
      </form>
    </Cartao>
  );
}

function SegundoFator({ eu, recarregar }: { eu: Eu; recarregar: () => Promise<void> }) {
  const [inicio, setInicio] = useState<{ segredo: string; uri: string } | null>(null);
  const [codigo, setCodigo] = useState("");
  const [senha, setSenha] = useState("");
  const [codigos, setCodigos] = useState<string[] | null>(null);
  const { enviando, erro, enviar } = useEnvio();

  const comecar = enviar(async () => setInicio(await api("POST", "/2fa/iniciar")));
  const ligar = enviar(async () => {
    const r = await api<{ codigosRecuperacao: string[] }>("POST", "/2fa/ligar", { codigo, senhaAtual: senha });
    setCodigos(r.codigosRecuperacao);
    setInicio(null); setCodigo(""); setSenha("");
    await recarregar();
  });
  const desligar = enviar(async () => { await api("DELETE", "/2fa", { senhaAtual: senha }); setSenha(""); setCodigos(null); await recarregar(); });

  return (
    <Cartao titulo="Segundo fator">
      {codigos ? (
        <>
          <Aviso tipo="ok">Segundo fator ligado. Guarde estes códigos: cada um vale uma vez, se você perder o celular.</Aviso>
          <ul className="codigos">{codigos.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
        </>
      ) : eu.doisFatores ? (
        <form onSubmit={desligar} className="form-app">
          <Aviso tipo="ok">Ligado. Ao entrar, pedimos o código do aplicativo autenticador.</Aviso>
          <Campo rotulo="Senha atual" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
          <div className="cv-fileira"><button className="cv-botao cv-secundario" disabled={enviando}>Desligar o segundo fator</button></div>
        </form>
      ) : inicio ? (
        <form onSubmit={ligar} className="form-app">
          <p className="dica-linha">No aplicativo autenticador, adicione esta chave:</p>
          <p><code className="chave-totp">{inicio.segredo}</code></p>
          <p className="dica-linha"><a href={inicio.uri}>Abrir no aplicativo do celular</a></p>
          <Campo rotulo="Código de 6 dígitos" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} value={codigo} onChange={(e) => setCodigo(e.target.value)} />
          <Campo rotulo="Senha atual" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
          <div className="cv-fileira"><button className="cv-botao" disabled={enviando}>Ligar</button></div>
        </form>
      ) : !eu.emailVerificado ? (
        <p className="dica-linha">Confirme seu e-mail para poder ligar o segundo fator.</p>
      ) : (
        <>
          <p className="dica-linha">Recomendado: além da senha, um código do celular ao entrar.</p>
          <div className="cv-fileira"><button className="cv-botao" onClick={() => void comecar()} disabled={enviando}>Ligar o segundo fator</button></div>
        </>
      )}
      <Aviso tipo="erro">{erro}</Aviso>
    </Cartao>
  );
}

interface Sessao { id: string; agente: string | null; criadaEm: string; usadaEm: string; atual: boolean }
const navegador = (a: string | null) => {
  if (!a) return "Navegador desconhecido";
  const n = /Edg\//.test(a) ? "Edge" : /Firefox\//.test(a) ? "Firefox" : /Chrome\//.test(a) ? "Chrome" : /Safari\//.test(a) ? "Safari" : "Navegador";
  const s = /Android/.test(a) ? "Android" : /iPhone|iPad/.test(a) ? "iOS" : /Windows/.test(a) ? "Windows" : /Mac OS/.test(a) ? "Mac" : /Linux/.test(a) ? "Linux" : "";
  return s ? `${n} no ${s}` : n;
};

function Sessoes() {
  const [lista, setLista] = useState<Sessao[]>([]);
  const { erro, enviar } = useEnvio();
  const carregar = () => api<Sessao[]>("GET", "/sessoes").then(setLista);
  useEffect(() => { void carregar(); }, []);
  const encerrar = (s: Sessao) => enviar(async () => {
    await api("DELETE", `/sessoes/${s.id}`);
    if (s.atual) ir("/entrar", true); else await carregar();
  })();
  return (
    <Cartao titulo="Sessões ativas">
      <ul className="lista-simples">
        {lista.map((s) => (
          <li key={s.id}>
            <span>{navegador(s.agente)}{s.atual ? " (esta)" : ""}<small>Usada em {dataHora(s.usadaEm)}</small></span>
            <button className="cv-chip" onClick={() => void encerrar(s)}>Encerrar</button>
          </li>
        ))}
      </ul>
      <Aviso tipo="erro">{erro}</Aviso>
    </Cartao>
  );
}

function Atividade() {
  const [lista, setLista] = useState<{ acao: string; em: string }[]>([]);
  useEffect(() => { void api<{ acao: string; em: string }[]>("GET", "/atividade").then(setLista); }, []);
  return (
    <Cartao titulo="Atividade recente">
      <ul className="lista-simples">
        {lista.slice(0, 15).map((a, i) => <li key={i}><span>{ACOES[a.acao] ?? a.acao}<small>{dataHora(a.em)}</small></span></li>)}
      </ul>
    </Cartao>
  );
}

function ApagarConta() {
  const [aberto, setAberto] = useState(false);
  const [senha, setSenha] = useState("");
  const { enviando, erro, enviar } = useEnvio();
  const apagar = enviar(async () => { await api("DELETE", "/eu", { senhaAtual: senha }); location.assign("/entrar"); });
  return (
    <Cartao titulo="Apagar minha conta">
      {aberto ? (
        <form onSubmit={apagar} className="form-app">
          <Aviso tipo="erro">Apaga a conta e todos os sites, sem volta. O Cluvino some dos seus sites.</Aviso>
          <Campo rotulo="Senha atual" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
          <Aviso tipo="erro">{erro}</Aviso>
          <div className="cv-fileira">
            <button className="cv-botao perigo" disabled={enviando}>Apagar tudo</button>
            <button type="button" className="cv-botao cv-secundario" onClick={() => setAberto(false)}>Cancelar</button>
          </div>
        </form>
      ) : (
        <div className="cv-fileira"><button className="cv-botao cv-secundario" onClick={() => setAberto(true)}>Apagar minha conta</button></div>
      )}
    </Cartao>
  );
}
