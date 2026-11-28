/* Entrar, criar conta, esqueci a senha, nova senha e confirmar e-mail. */
import { useEffect, useState, type ReactNode } from "react";
import { Cluvino } from "@cluvino/nucleo";
import { api, ErroApi } from "../api";
import { Aviso, Campo, useEnvio } from "../pecas";
import { ir, Link } from "../rotas";

function Moldura({ titulo, children, rodape }: { titulo: string; children: ReactNode; rodape?: ReactNode }) {
  return (
    <main className="acesso">
      <div className="acesso-cluvino" aria-hidden="true"><Cluvino forma="balao" cor="coral" humor="feliz" tamanho={72} /></div>
      <section className="cv-cartao cartao-app">
        <h1>{titulo}</h1>
        {children}
      </section>
      {rodape && <p className="acesso-rodape">{rodape}</p>}
    </main>
  );
}

export function Entrar({ aoEntrar }: { aoEntrar: () => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [codigo, setCodigo] = useState("");
  const [passo, setPasso] = useState<"senha" | "2fa" | "recuperacao">("senha");
  const { enviando, erro, setErro, enviar } = useEnvio();

  const entrar = enviar(async () => {
    try {
      const extra = passo === "2fa" ? { codigo } : passo === "recuperacao" ? { codigoRecuperacao: codigo } : {};
      await api("POST", "/sessao", { email, senha, ...extra });
    } catch (e) {
      if (e instanceof ErroApi && e.dados.precisa2fa) { setPasso("2fa"); setErro(null); return; }
      throw e;
    }
    await aoEntrar();
    const volta = new URLSearchParams(location.search).get("volta");
    ir(volta && volta.startsWith("/") && !volta.startsWith("//") ? volta : "/", true);
  });

  return (
    <Moldura titulo="Entrar" rodape={<>Ainda não tem conta? <Link href="/criar-conta">Criar meu Cluvino</Link></>}>
      <form onSubmit={entrar} className="form-app">
        {passo === "senha" ? (
          <>
            <Campo rotulo="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Campo rotulo="Senha" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
          </>
        ) : (
          <Campo
            rotulo={passo === "2fa" ? "Código do aplicativo autenticador" : "Código de recuperação"}
            autoComplete="one-time-code" inputMode={passo === "2fa" ? "numeric" : "text"} required autoFocus
            value={codigo} onChange={(e) => setCodigo(e.target.value)}
          />
        )}
        <Aviso tipo="erro">{erro}</Aviso>
        <button className="cv-botao" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</button>
        {passo !== "senha" && (
          <button type="button" className="botao-link" onClick={() => { setCodigo(""); setPasso(passo === "2fa" ? "recuperacao" : "2fa"); }}>
            {passo === "2fa" ? "Usar um código de recuperação" : "Usar o aplicativo autenticador"}
          </button>
        )}
      </form>
      <p className="acesso-link"><Link href="/esqueci">Esqueci a senha</Link></p>
    </Moldura>
  );
}

export function CriarConta() {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [feito, setFeito] = useState<string | null>(null);
  const { enviando, erro, enviar } = useEnvio();
  const criar = enviar(async () => {
    const r = await api<{ mensagem: string }>("POST", "/contas", { nome, email, senha });
    setFeito(r.mensagem);
  });
  return (
    <Moldura titulo="Criar meu Cluvino" rodape={<>Já tem conta? <Link href="/entrar">Entrar</Link></>}>
      {feito ? <Aviso tipo="ok">{feito}</Aviso> : (
        <form onSubmit={criar} className="form-app">
          <Campo rotulo="Seu nome" autoComplete="name" required maxLength={80} value={nome} onChange={(e) => setNome(e.target.value)} />
          <Campo rotulo="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Campo rotulo="Senha" type="password" autoComplete="new-password" required minLength={12} maxLength={128} dica="Pelo menos 12 caracteres. Uma frase serve." value={senha} onChange={(e) => setSenha(e.target.value)} />
          <Aviso tipo="erro">{erro}</Aviso>
          <button className="cv-botao" disabled={enviando}>{enviando ? "Criando…" : "Criar conta"}</button>
        </form>
      )}
    </Moldura>
  );
}

export function Esqueci() {
  const [email, setEmail] = useState("");
  const [feito, setFeito] = useState<string | null>(null);
  const { enviando, erro, enviar } = useEnvio();
  const pedir = enviar(async () => { setFeito((await api<{ mensagem: string }>("POST", "/senha/esqueci", { email })).mensagem); });
  return (
    <Moldura titulo="Esqueci a senha" rodape={<Link href="/entrar">Voltar para entrar</Link>}>
      {feito ? <Aviso tipo="ok">{feito}</Aviso> : (
        <form onSubmit={pedir} className="form-app">
          <Campo rotulo="E-mail da conta" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Aviso tipo="erro">{erro}</Aviso>
          <button className="cv-botao" disabled={enviando}>Mandar o link</button>
        </form>
      )}
    </Moldura>
  );
}

/** O token chega depois do # do link do e-mail; some da barra de endereço assim que é lido. */
function useTokenDoLink(): string {
  const [token] = useState(() => location.hash.slice(1));
  useEffect(() => { if (location.hash) history.replaceState(null, "", location.pathname); }, []);
  return token;
}

export function NovaSenha() {
  const token = useTokenDoLink();
  const [senha, setSenha] = useState("");
  const [feito, setFeito] = useState<string | null>(null);
  const { enviando, erro, enviar } = useEnvio();
  const salvar = enviar(async () => { setFeito((await api<{ mensagem: string }>("POST", "/senha/nova", { token, senha })).mensagem); });
  return (
    <Moldura titulo="Senha nova" rodape={<Link href="/entrar">Entrar</Link>}>
      {feito ? <Aviso tipo="ok">{feito}</Aviso> : (
        <form onSubmit={salvar} className="form-app">
          <Campo rotulo="Senha nova" type="password" autoComplete="new-password" required minLength={12} maxLength={128} dica="Pelo menos 12 caracteres." value={senha} onChange={(e) => setSenha(e.target.value)} />
          <Aviso tipo="erro">{erro}</Aviso>
          <button className="cv-botao" disabled={enviando}>Salvar senha</button>
        </form>
      )}
    </Moldura>
  );
}

export function Verificar({ aoConfirmar }: { aoConfirmar: () => Promise<void> }) {
  const token = useTokenDoLink();
  const [estado, setEstado] = useState<{ tipo: "info" | "ok" | "erro"; texto: string }>({ tipo: "info", texto: "Confirmando…" });
  useEffect(() => {
    api<{ mensagem: string }>("POST", "/contas/verificar", { token })
      .then((r) => { setEstado({ tipo: "ok", texto: r.mensagem }); return aoConfirmar(); })
      .catch((e) => setEstado({ tipo: "erro", texto: e instanceof ErroApi ? e.message : "Não foi possível confirmar." }));
  }, []);
  return (
    <Moldura titulo="Confirmar e-mail" rodape={<Link href="/">Ir para meus sites</Link>}>
      <Aviso tipo={estado.tipo}>{estado.texto}</Aviso>
    </Moldura>
  );
}
