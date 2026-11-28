---
title: Perguntas frequentes
description: Dúvidas comuns sobre o Cluvino.
---

## Ele não apareceu no meu site

Confira se o código está antes de `</body>` em todas as páginas e se o ID é o do seu site. A configuração fica em cache por até 5 minutos. Abra o site com `#cluvino-teste` para ver o [modo de teste](/eventos/modo-de-teste/).

## Ele aparece, mas não comemora as compras

Veja se a sua loja publica `purchase` na `dataLayer` (o modo de teste mostra se a `dataLayer` foi encontrada). Senão, monte uma [regra](/eventos/regras/) de endereço para a página de obrigado, ou use a [detecção automática](/deteccao/assistente/).

## Confirmei o e-mail?

Sites de contas sem e-mail confirmado não aparecem. Confirme pelo link do e-mail, ou peça outro na tela **Conta** do app.

## Funciona com o meu chat?

Sim. Use `cluvino("aoClicar", abrirMeuChat)` para abrir o chat no clique, e os eventos `ouvindo`, `respondendo` e `respondeu` para ele acompanhar a conversa.

## Posso usar mais de um Cluvino na mesma página?

Não no mesmo site: o código de instalação monta um só. Para outras prévias, use o [componente React](/dev/componente-react/).

## Ele deixa o site mais lento?

Não. Veja [desempenho](/privacidade/#desempenho).
