/* O app do cliente: carrega a sessão, escolhe a página pelo caminho e desenha a barra do topo. */
import { useEffect, useState } from "react";
import { Cluvino } from "@cluvino/nucleo";
import { api, ErroApi, type Eu } from "./api";
import { Aviso } from "./pecas";
import { Conta } from "./paginas/Conta";
import { CriarConta, Entrar, Esqueci, NovaSenha, Verificar } from "./paginas/Acesso";
import { Site } from "./paginas/Site";
import { Sites } from "./paginas/Sites";
import { ir, Link, useCaminho } from "./rotas";

const PUBLICAS = ["/entrar", "/criar-conta", "/esqueci", "/conta/nova-senha", "/conta/verificar"];

export function App() {
  const caminho = useCaminho();
  const [eu, setEu] = useState<Eu | null | undefined>(undefined);
  const carregar = async () => {
    try { setEu(await api<Eu>("GET", "/eu")); } catch (e) { if (e instanceof ErroApi && e.status === 401) setEu(null); else throw e; }
  };
  // POR QUE: um 503, 500 ou queda de rede na primeira carga mostra o motivo e um botão, nunca uma tela em branco
  const [falha, setFalha] = useState<string | null>(null);
  const iniciar = () => {
    setFalha(null);
    carregar().catch((e: unknown) => setFalha(e instanceof ErroApi ? e.message : "Algo deu errado. Tente de novo."));
  };
  useEffect(iniciar, []);

  const publica = PUBLICAS.includes(caminho);
  useEffect(() => {
    if (eu === null && !publica) ir(`/entrar?volta=${encodeURIComponent(caminho)}`, true);
    if (eu && (caminho === "/entrar" || caminho === "/criar-conta")) ir("/", true);
  }, [eu, caminho]);

  if (eu === undefined) {
    return falha ? (
      <main className="pagina">
        <Aviso tipo="erro">{falha}</Aviso>
        <div className="cv-fileira"><button className="cv-botao" onClick={iniciar}>Tentar de novo</button></div>
      </main>
    ) : null;
  }
  if (publica) {
    if (caminho === "/entrar") return <Entrar aoEntrar={carregar} />;
    if (caminho === "/criar-conta") return <CriarConta />;
    if (caminho === "/esqueci") return <Esqueci />;
    if (caminho === "/conta/nova-senha") return <NovaSenha />;
    return <Verificar aoConfirmar={carregar} />;
  }
  if (!eu) return null;

  const sair = async () => { await api("DELETE", "/sessao").catch(() => undefined); setEu(null); ir("/entrar", true); };
  const site = /^\/sites\/([23456789abcdefghjkmnpqrstuvwxyz]{8}|cluvinoo)(\/instalar|\/deteccao)?$/.exec(caminho);

  return (
    <>
      <header className="barra">
        <Link href="/" className="marca" aria-label="Cluvino, meus sites">
          <Cluvino forma="balao" cor="coral" tamanho={28} />
          <span>Cluvino</span>
        </Link>
        <nav className="cv-fileira" aria-label="Menu">
          <Link href="/" className="cv-chip" aria-current={caminho === "/" || site ? "page" : undefined}>Meus sites</Link>
          <Link href="/conta" className="cv-chip" aria-current={caminho === "/conta" ? "page" : undefined}>Conta</Link>
          <button className="cv-chip" onClick={() => void sair()}>Sair</button>
        </nav>
      </header>
      {!eu.emailVerificado && caminho !== "/conta" && (
        <p className="faixa">Confirme seu e-mail para o Cluvino aparecer nos seus sites. <Link href="/conta">Ver</Link></p>
      )}
      {caminho === "/" ? <Sites />
        : caminho === "/conta" ? <Conta eu={eu} recarregar={carregar} />
        : site ? <Site key={site[1]} id={site[1]} aba={site[2] === "/instalar" ? "instalar" : site[2] === "/deteccao" ? "deteccao" : "aparencia"} />
        : <main className="pagina"><h1>Página não encontrada</h1><Link href="/">Voltar para meus sites</Link></main>}
    </>
  );
}
