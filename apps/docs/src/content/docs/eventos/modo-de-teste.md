---
title: Modo de teste
description: Veja no seu site o que o Cluvino detectou, e por qual camada.
---

Abra o seu site com `#cluvino-teste` no fim do endereço:

```
https://minhaloja.com.br/#cluvino-teste
```

Um painel pequeno aparece no canto, só para você. Ele mostra:

- se a `dataLayer` do Google foi encontrada;
- as regras ativas;
- cada evento detectado na hora, com a camada que detectou (dataLayer, regra, atributo HTML ou `cluvino()`);
- erros contidos numa camada, se houver.

O painel vem num arquivo à parte (`cluvino-teste.js`), que só carrega com `#cluvino-teste`. Ele não pesa para os visitantes comuns, e nada sai do navegador.
