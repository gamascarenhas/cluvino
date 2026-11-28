---
title: CSP do seu site
description: A Content Security Policy mínima para o Cluvino funcionar.
---

Se o seu site usa Content Security Policy, libere:

```
script-src https://cdn.cluvino.com;
connect-src https://api.cluvino.com;
```

- `script-src`: o `cluvino.js` (e o `cluvino-teste.js` do [modo de teste](/eventos/modo-de-teste/)) vêm do CDN.
- `connect-src`: o widget busca a configuração na API.

O CSS do Cluvino entra por `adoptedStyleSheets`, que não depende de `unsafe-inline` em `style-src`. Os estilos de animação são atributos `style` nos elementos dele.

A primeira linha do código de instalação é um script inline (a fila). Com uma CSP sem `unsafe-inline`, libere o hash dela ou ponha a linha num arquivo do seu site.
