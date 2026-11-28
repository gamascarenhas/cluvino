---
title: Privacidade, LGPD e desempenho
description: O que o Cluvino lê, o que ele nunca lê, tamanho do arquivo e acessibilidade.
---

## O que o widget lê

- Os nomes dos eventos da `dataLayer` (como `purchase`).
- O endereço da página.
- Se um elemento existe, apareceu ou foi clicado (pelas suas regras).
- O texto de botões, só para as regras de "clique no botão com o texto".

## O que ele nunca lê

- Valores de campos e textos digitados.
- Senhas, cookies e dados de pagamento.
- O `localStorage` do seu site.

## O que ele guarda e manda

- Não usa cookies.
- Para regras "uma vez por visita", guarda só os IDs das regras disparadas na `sessionStorage` da aba, que some ao fechar.
- A única chamada é buscar a configuração do seu site. Nada sobre o visitante volta para nós.

## Desempenho

- Cerca de 31 KB compactado, com a detecção. O build falha acima de 35 KB.
- Carrega com `async`, sem travar a página.
- Se a configuração não vier, ele aparece com o padrão e não tenta de novo em laço.

## Acessibilidade

- Funciona com teclado: Tab chega nele, Enter e espaço clicam.
- Respeita a opção de reduzir movimento do sistema.

A política de privacidade completa está em [cluvino.com/privacidade](https://cluvino.com/privacidade/).
