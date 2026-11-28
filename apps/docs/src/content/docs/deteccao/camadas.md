---
title: Como ele percebe o que acontece
description: As quatro camadas de detecção, explicadas para quem não programa.
---

O Cluvino percebe o que acontece no seu site em quatro camadas. Todas rodam no navegador do visitante, sem mandar nada para lugar nenhum.

:::tip[Sem IA olhando o seu site]
Não existe IA observando o site em tempo real. Ela seria lenta, cara e precisaria ver o que o visitante faz. A IA só ajuda uma vez, no app, a [sugerir as regras](/deteccao/assistente/).
:::

## 1. Eventos do Google (automático)

Se a sua loja usa o Google Analytics 4 ou o Google Tag Manager, ela já avisa compras e carrinho numa lista chamada `dataLayer`. O Cluvino lê essa lista, sem atrapalhar o Google. Veja [o que é detectado sozinho](/deteccao/datalayer/).

## 2. Regras sem código

No app, aba **Detecção**, você monta regras como "quando o endereço tiver `/obrigado`, comemore a compra". Veja [regras](/eventos/regras/).

## 3. Atributos no HTML

Quem mexe no HTML pode marcar um botão com `data-cluvino-evento="compra"`. Veja [atributos](/eventos/atributos/).

## 4. Código

Para controle total, `cluvino("evento", "compra")`. Veja [comandos](/comandos/).

## E se algo der errado?

Cada camada roda isolada. Se uma falhar, as outras seguem funcionando e o seu site não é afetado. Para ver o que foi detectado, use o [modo de teste](/eventos/modo-de-teste/).
