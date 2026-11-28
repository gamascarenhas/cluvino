---
title: Instalação por plataforma
description: HTML puro, WordPress, WooCommerce, Shopify, Nuvemshop, Wix e Google Tag Manager.
---

Em todas elas, o código é o mesmo da [instalação em 1 minuto](/instalacao/). Muda só onde colar.

## HTML puro

Cole antes de `</body>` em todas as páginas. Se o site tem um rodapé comum, cole nele.

## WordPress

Use o plugin do Cluvino: em **Configurações > Cluvino**, cole o ID do site. Ele coloca o script em todas as páginas.

Sem o plugin, cole o código no rodapé do tema (`footer.php`) ou num plugin de "códigos no rodapé".

## WooCommerce

Use o plugin do Cluvino. Com o WooCommerce ativo, ele já avisa compras (página de pedido recebido) e carrinho (produto adicionado) pela `dataLayer`, sem duplicar o que outro plugin do Google Analytics já publica, e sem nenhum dado do comprador.

## Shopify

**Loja virtual > Temas > Editar código > `theme.liquid`**, antes de `</body>`. Se a loja usa o Google Analytics 4 da Shopify, compras e carrinho já são detectados.

## Nuvemshop

**Configurações > Códigos externos**, no campo de scripts do rodapé. Para a página de obrigado, cole também no campo de **Conversões**.

## Wix

**Configurações > Código personalizado > Adicionar código**, em **todas as páginas**, no **fim do body**.

## Google Tag Manager

1. Nova tag do tipo **HTML personalizado**.
2. Cole o código.
3. Acionador: **All Pages**.
4. Publique.

Com o GTM, os eventos de e-commerce da sua `dataLayer` já são lidos pelo Cluvino.
