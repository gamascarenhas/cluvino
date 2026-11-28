---
title: Rota pública
description: GET /v1/sites/:id.json, a configuração que o widget busca.
---

```http
GET https://api.cluvino.com/v1/sites/k7m2qx9a.json
```

Devolve a [`ConfigSite`](/dev/configsite/) do site, e nada além dela.

- `Access-Control-Allow-Origin: *`, sem cookies.
- `Cache-Control: public, max-age=300`: a configuração fica em cache por até 5 minutos.
- `ETag`: com `If-None-Match`, responde `304` quando não mudou.
- Site inexistente, de conta sem e-mail confirmado, ou ID fora do formato: `404` com `{"erro":"Site não encontrado."}`.

Os IDs de site têm 8 caracteres de `23456789abcdefghjkmnpqrstuvwxyz`.

## Instalação confirmada

Quando o pedido vem do domínio cadastrado no site (ou de um subdomínio dele), pelo `Origin` ou pelo `Referer`, o site passa a contar como instalado. Pedidos de outros lugares recebem a configuração igual, mas não contam.

## Versões

`/v1/cluvino.js` sempre aponta para a última versão 1.x. Quem quiser travar numa versão usa `/v1.2.3/cluvino.js`, que nunca muda, com o atributo `integrity` (Subresource Integrity): o navegador recusa o arquivo se ele for alterado. A aba **Instalar** do app oferece esse código.
