/* Envio de e-mail atrás de uma interface própria; a implementação é SMTP.
   Em dev e nos testes o SMTP é o Mailpit, que não envia para ninguém. Em produção, um provedor real.
   POR QUE: o link do e-mail dá acesso à conta, então nunca vai para o log. */
import nodemailer from "nodemailer";
import { ambiente } from "./ambiente";
import { log, mascarar } from "./log";

export interface Mensagem { para: string; assunto: string; texto: string }
export interface Correio { enviar(m: Mensagem): Promise<void> }

const transporte = nodemailer.createTransport(ambiente.smtpUrl);

export const correio: Correio = {
  async enviar(m) {
    try {
      await transporte.sendMail({ from: ambiente.remetente, to: m.para, subject: m.assunto, text: m.texto });
      log.info("e-mail enviado", { para: mascarar(m.para), assunto: m.assunto });
    } catch (e) {
      log.erro("falha ao enviar e-mail", { para: mascarar(m.para), erro: (e as Error).message });
    }
  },
};

/** Envia sem segurar a resposta: o tempo de resposta não pode revelar se um e-mail tem conta. */
export const enviarDepois = (m: Mensagem) => { setImmediate(() => void correio.enviar(m)); };
