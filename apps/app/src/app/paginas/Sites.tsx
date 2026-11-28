/* Meus sites: lista com miniatura do Cluvino animado, e criar, abrir, duplicar e apagar. */
import { useEffect, useState } from "react";
import { Cluvino } from "@cluvino/nucleo";
import { api, data, type Site } from "../api";
import { Aviso, useEnvio } from "../pecas";
import { ir, Link } from "../rotas";

export function Sites() {
  const [sites, setSites] = useState<Site[] | null>(null);
  const [apagando, setApagando] = useState<string | null>(null);
  const { enviando, erro, enviar } = useEnvio();
  const carregar = () => api<Site[]>("GET", "/sites").then(setSites);
  useEffect(() => { void enviar(carregar)(); }, []);

  const novo = enviar(async () => {
    const s = await api<Site>("POST", "/sites", { nome: "Meu site" });
    ir(`/sites/${s.id}`);
  });
  const duplicar = (id: string) => enviar(async () => { await api("POST", `/sites/${id}/duplicar`); await carregar(); })();
  const apagar = (id: string) => enviar(async () => { await api("DELETE", `/sites/${id}`); setApagando(null); await carregar(); })();

  return (
    <main className="pagina">
      <div className="titulo-pagina">
        <h1>Meus sites</h1>
        <button className="cv-botao" onClick={() => void novo()} disabled={enviando}>Novo site</button>
      </div>
      <Aviso tipo="erro">{erro}</Aviso>
      {sites?.length === 0 && <p className="vazio">Nenhum site ainda. Crie o primeiro e monte seu Cluvino.</p>}
      <ul className="lista-sites">
        {sites?.map((s) => (
          <li key={s.id} className="cv-cartao item-site">
            <Link href={`/sites/${s.id}`} className="item-site-link" aria-label={`Abrir ${s.nome}`}>
              <span className="miniatura" aria-hidden="true">
                <Cluvino forma={s.config.personagem.forma} cor={s.config.personagem.cor} chapeu={s.config.personagem.chapeu}
                  corChapeu={s.config.personagem.corChapeu ?? undefined} corDetalheChapeu={s.config.personagem.corDetalheChapeu ?? undefined}
                  humor={s.config.comportamento.humor} tamanho={56} />
              </span>
              <span className="item-site-texto">
                <strong>{s.nome}</strong>
                <small>{s.dominio ?? "sem domínio"}</small>
                <small>Mudou em {data(s.atualizadoEm)}</small>
              </span>
            </Link>
            <div className="cv-fileira acoes-site">
              <Link href={`/sites/${s.id}`} className="cv-chip">Abrir</Link>
              <button className="cv-chip" onClick={() => void duplicar(s.id)} disabled={enviando}>Duplicar</button>
              {apagando === s.id ? (
                <>
                  <button className="cv-chip perigo" onClick={() => void apagar(s.id)} disabled={enviando}>Apagar de vez</button>
                  <button className="cv-chip" onClick={() => setApagando(null)}>Cancelar</button>
                </>
              ) : (
                <button className="cv-chip" onClick={() => setApagando(s.id)}>Apagar</button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
