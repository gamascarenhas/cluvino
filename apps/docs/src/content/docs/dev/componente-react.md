---
title: O componente Cluvino no React
description: Use o personagem direto num projeto React.
---

O personagem é um componente React (`@cluvino/nucleo`). Ele coloca o próprio CSS na página, ou no shadow DOM onde estiver.

```tsx
import { Cluvino } from "@cluvino/nucleo";

export function Ajuda() {
  return <Cluvino forma="bolha" cor="azul" chapeu="coroa" humor="feliz" tamanho={120} seguirMouse />;
}
```

| Prop | O que é |
| --- | --- |
| `forma`, `cor`, `chapeu`, `corChapeu`, `corDetalheChapeu` | a aparência |
| `humor` | um dos [humores](/personalizacao/humores/) |
| `tamanho` | largura em pixels |
| `seguirMouse` | os olhos seguem o ponteiro |
| `olharPara` | um ponto `{ x, y }` para onde ele olha |

`Mascote` continua exportado como apelido de `Cluvino`, para não quebrar código antigo.

Para o widget completo (canto, eventos, cochilo e passeio) dentro de um elemento, use `montar` do widget:

```ts
import { montar } from "@cluvino/widget/montar";

const cluvino = montar({ personagem: { forma: "nuvem" } }, { container: document.getElementById("previa")! });
cluvino.evento("compra");
```
