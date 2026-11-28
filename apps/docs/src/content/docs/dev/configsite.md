---
title: A ConfigSite
description: O objeto de configuração de um site, completo.
---

A configuração de um site é um único objeto, a `ConfigSite` (`packages/config/src/esquema.ts`). O app gera, o servidor guarda e o widget lê. Tudo que vem de fora passa por `normalizar()`, que aceita só valores conhecidos e completa o resto com o padrão.

```json
{
  "versao": 1,
  "personagem": { "forma": "balao", "cor": "coral", "chapeu": null, "corChapeu": null, "corDetalheChapeu": null },
  "comportamento": { "humor": "normal", "seguirMouse": false, "passear": true, "passearNoCelular": true, "cochilarApos": 60 },
  "posicao": { "lado": "direita", "tamanho": "medio", "distancia": 24 },
  "eventos": {},
  "deteccao": {
    "dataLayer": true,
    "mapa": { "purchase": "compra", "add_to_cart": "carrinho", "begin_checkout": "novidade", "view_search_results": "semResultado", "sign_up": "carrinho", "generate_lead": "carrinho", "exception": "erro" },
    "regras": []
  },
  "clique": { "acao": "evento", "link": null }
}
```

## Campos

| Campo | Valores |
| --- | --- |
| `personagem.forma` | uma [forma registrada](/personalizacao/formas-e-cores/) |
| `personagem.cor`, `corChapeu`, `corDetalheChapeu` | nome de cor, `#hex` ou `rgb()` / `hsl()` |
| `comportamento.humor` | um dos [humores](/personalizacao/humores/) |
| `comportamento.cochilarApos` | segundos, de 0 (nunca) a 3600 |
| `posicao.tamanho` | `pequeno`, `medio` ou `grande` |
| `posicao.distancia` | pixels, de 0 a 120 |
| `eventos` | só o que muda em relação aos [eventos padrão](/eventos/eventos/), até 40 |
| `deteccao.regras` | até 40 [regras](/eventos/regras/) |
| `clique.acao` | `evento`, `link` ou `nada`; `link` só aceita `https:` |

## Regra de detecção

```json
{
  "id": "obrigado",
  "gatilho": { "tipo": "endereco", "modo": "contem", "valor": "/obrigado" },
  "evento": "compra",
  "limite": "pagina"
}
```

Gatilhos: `endereco` (`modo` `contem` ou `igual`, `valor`), `clique` (`seletor` ou `texto`), `aparece` (`seletor`), `tempo` (`segundos`, só com `chamar`) e `rolagem` (só com `chamar`). Limites: `pagina`, `visita` ou `sempre`.
