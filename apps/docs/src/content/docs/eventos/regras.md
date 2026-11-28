---
title: Regras sem código
description: Monte no app regras de endereço, clique, elemento que aparece, tempo e rolagem.
---

No app, aba **Detecção**, cada regra tem um **gatilho**, uma **reação** e **quantas vezes** vale.

## Gatilhos

| Gatilho | Exemplo |
| --- | --- |
| Endereço contém | `/obrigado` |
| Endereço é igual a | `/checkout/sucesso` |
| Clique em botão com o texto | `Comprar` (sem diferença de maiúsculas e acentos) |
| Clique no elemento | `.botao-comprar` (seletor CSS simples) |
| Elemento aparece | `.mensagem-erro` |
| Tempo na página | 30 s (só para chamar o visitante) |
| Rolagem até o fim | só para chamar o visitante |

## Quantas vezes

- **Uma vez por página**: vale de novo ao abrir outra página.
- **Uma vez por visita**: vale uma vez enquanto a aba estiver aberta.
- **Sempre**: toda vez que acontecer.

## Limites

- Até 40 regras por site.
- Textos curtos. Seletores CSS simples: classes, IDs, tags e atributos. Nada que execute código é aceito.
- Não existe expressão regular livre.

Os seletores só servem para saber se um elemento existe ou foi clicado. O Cluvino nunca lê o valor de campos.
