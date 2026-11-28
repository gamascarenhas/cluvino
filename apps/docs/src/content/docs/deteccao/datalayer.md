---
title: O que é detectado sozinho
description: A tabela de eventos da dataLayer (GA4 e Google Tag Manager) que o Cluvino entende.
---

O Cluvino lê os eventos que já estão na `window.dataLayer` quando ele carrega e passa a observar os que entram depois. O `push` original continua funcionando igual para o Google.

| Evento da `dataLayer` | Evento do Cluvino | O que ele faz |
| --- | --- | --- |
| `purchase` | `compra` | pula de alegria e depois agradece |
| `add_to_cart` | `carrinho` | fica feliz |
| `begin_checkout` | `novidade` | fica surpreso |
| `view_search_results` sem resultados | `semResultado` | fica confuso |
| `sign_up` e `generate_lead` | `carrinho` | fica feliz |
| `exception` | `erro` | fica triste |

Funciona com o formato do Tag Manager (`dataLayer.push({ event: "purchase" })`) e com o do `gtag("event", "purchase")`.

## Busca sem resultados

O GA4 não tem um campo padrão para "zero resultados". O Cluvino conta como sem resultados quando o evento `view_search_results` trouxer, em qualquer nível:

- `results`, `search_results` ou `number_of_results` igual a `0`; ou
- `ecommerce.items` como lista vazia.

Sem nenhum desses campos, ele não reage.

## Mudar ou desligar

No app, aba **Detecção**, você troca a reação de cada evento, desliga um evento ("Não usar") ou desliga a leitura da `dataLayer` inteira.
