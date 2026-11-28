---
title: Formas e chapéus novos
description: Registre formas, chapéus e cores próprios.
---

Registre antes de o Cluvino aparecer. Como os comandos ficam na fila, dá para registrar logo depois do código de instalação:

```js
cluvino("registrarCor", "marca", "#7A2BD1");
cluvino("registrarForma", "gota", { /* pontos do contorno, como em personagens.ts */ });
cluvino("registrarChapeu", "tiara", { /* peças do chapéu */ });
```

O formato das formas e dos chapéus está em `packages/nucleo/src/personagens.ts`. Uma forma ou um chapéu registrado só vale na página onde foi registrado; para usá-lo na configuração salva, registre em todas as páginas.
