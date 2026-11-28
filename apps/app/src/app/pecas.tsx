/* Peças pequenas de formulário e aviso, com as classes cv- do packages/ui. */
import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { ErroApi } from "./api";

export function Campo({ rotulo, dica, ...props }: InputHTMLAttributes<HTMLInputElement> & { rotulo: string; dica?: string }) {
  return (
    <label className="campo-form">
      <span>{rotulo}</span>
      <input {...props} />
      {dica && <small>{dica}</small>}
    </label>
  );
}

/** Mensagem de uma linha. Texto puro: o React escapa tudo, nunca vira HTML. */
export function Aviso({ tipo = "info", children }: { tipo?: "info" | "erro" | "ok"; children: ReactNode }) {
  if (!children) return null;
  return <p className={`aviso-linha ${tipo}`} role={tipo === "erro" ? "alert" : "status"}>{children}</p>;
}

/** Formulário com estado de envio e mensagem de erro da API. */
export function useEnvio() {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const enviar = (f: () => Promise<void>) => async (e?: FormEvent) => {
    e?.preventDefault();
    setEnviando(true);
    setErro(null);
    try { await f(); } catch (x) { setErro(x instanceof ErroApi ? x.message : "Algo deu errado. Tente de novo."); } finally { setEnviando(false); }
  };
  return { enviando, erro, setErro, enviar };
}

export function Cartao({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return (
    <section className="cv-cartao cartao-app">
      {titulo && <h2>{titulo}</h2>}
      {children}
    </section>
  );
}
