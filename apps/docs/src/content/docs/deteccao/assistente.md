---
title: Detecção automática
description: O assistente que visita o seu site e sugere regras.
---

No app, aba **Detecção**, o botão **Detectar automaticamente** visita algumas páginas públicas do seu site e sugere regras, como "Encontrei sua página de obrigado. Ligar à comemoração de compra?". Você aprova ou ignora cada sugestão. Nada é aplicado sem aprovação.

## O que ele procura

- Páginas de obrigado e de pedido concluído.
- Botões de carrinho e de finalizar compra.
- Mensagens de erro e o aviso de busca sem resultado.
- Se a loja já usa a `dataLayer` do Google e qual é a plataforma (Shopify, Nuvemshop, WooCommerce, VTEX, Wix ou WordPress).

## Limites

- Só visita o domínio cadastrado no site, e só páginas públicas.
- Respeita o `robots.txt` do seu site. O agente se identifica como `CluvinoDetector`.
- No máximo 10 páginas e 15 segundos por detecção, e 20 detecções por dia.
- Não executa o JavaScript das páginas e não guarda o conteúdo baixado: só as sugestões.

## E a IA?

Quando ligada, a IA só organiza e explica o que as heurísticas já acharam. Ela não inventa regras, não cria links e não vê nada da sua conta. Sem IA, as sugestões vêm só das heurísticas.
