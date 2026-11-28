---
title: Comandos
description: evento, humor, passear, voltar, aoClicar, config e remover.
---

Todos os comandos usam a função `cluvino()`. Pode chamar antes de o script carregar: os pedidos ficam na fila e rodam assim que ele estiver pronto.

## evento

Reage a um [evento](/eventos/eventos/).

```js
cluvino("evento", "compra");
```

Sem acesso a scripts, também dá para avisar com um evento de página:

```js
document.dispatchEvent(new CustomEvent("cluvino", { detail: "compra" }));
```

## humor

Muda de humor. Com uma duração em milissegundos, volta sozinho ao humor de sempre.

```js
cluvino("humor", "feliz", 3000);
```

Veja os [humores](/personalizacao/humores/). Humor desconhecido é ignorado.

## passear e voltar

```js
cluvino("passear"); // dá uma volta voando pela página
cluvino("voltar");  // volta voando para o canto
```

## aoClicar

Chama a sua função quando o visitante clica nele. Bom para abrir o seu chat.

```js
cluvino("aoClicar", function () { abrirMeuChat(); });
```

Com a ação de clique "Abrir o chat do site", o Cluvino também dispara o evento de página `cluvino:clique`:

```js
document.addEventListener("cluvino:clique", abrirMeuChat);
```

## config

Muda uma parte da configuração na hora, só nesta página.

```js
cluvino("config", { personagem: { cor: "verde" } });
```

## remover

Tira o Cluvino da página.

```js
cluvino("remover");
```
