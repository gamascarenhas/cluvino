---
title: Atributos no HTML
description: Marque botões e mensagens sem escrever JavaScript.
---

## No clique

```html
<button data-cluvino-evento="compra">Finalizar pedido</button>
```

Ao clicar, o Cluvino reage ao evento `compra`.

## Quando aparece

```html
<div class="aviso" data-cluvino-ao-aparecer="erro">Cartão recusado</div>
```

Quando o elemento aparece na página (inclusive se ele estava escondido e passou a ser mostrado), o Cluvino reage ao evento `erro`, uma vez por elemento.

Só nomes de evento conhecidos funcionam. Veja a [lista de eventos](/eventos/eventos/).
