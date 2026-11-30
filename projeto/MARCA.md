# Cluvino

Cluvino é um mascote em forma de balão de fala que vive no site dos clientes e reage ao que acontece ali: uma compra, um cupom, um erro. A marca é o balão coral. Cada produto tem um personagem de outra cor e outra forma, e a interface segue a cor do personagem ativo.

## Voz

Frases curtas e diretas, em português. Mensagens que guiam o usuário cabem em uma ou duas linhas. Nada de exclamação em excesso nem emoji na interface.

## Logo

O logo é o balão coral com o nome "cluvino" em minúsculas, na Sora 600, em preto. Sobre coral, o balão e o nome ficam brancos. Sobre preto, o balão continua coral e o nome fica branco. Onde a marca é divulgada, como site, redes sociais, anúncios e ícone de app, aparece sempre o balão coral. Os arquivos estão em `packages/ui/logo/svg`.

## Cores

São três camadas.

O núcleo da marca é fixo: `coral`, `preto` e `branco`. O preto é neutro, sem nenhum azul.

As cores de contexto são sete, uma por personagem: coral, azul, verde, roxo, amarelo, rosa e preto. Cada uma tem três tons:

| Tom | Onde | Exemplo |
| --- | --- | --- |
| vivo, `azul` | personagem, ilustração, fundo do botão, barra de progresso | `#1E90E6` |
| escuro, `azul-escuro` | links, etiquetas, texto na cor sobre branco | `#1567B3` |
| profundo, `azul-profundo` | texto dentro do botão daquela cor | `#07243F` |

A cor de contexto manda na interface. Escolheu o personagem azul, o botão de salvar fica azul. No código isso é uma classe: `cv-cor-azul` num elemento pai troca `--ctx`, `--ctx-escuro`, `--ctx-profundo` e `--ctx-link` de tudo que está dentro. Sem classe, vale o coral.

Os cinzas neutros servem para bordas, fundos e texto de apoio: `cinza-50`, `cinza-200`, `cinza-400`, `cinza-600` e `cinza-800`. Para a interface, use os tokens de papel `fundo`, `superficie`, `texto`, `texto-secundario` e `borda`, que já trocam no tema escuro.

Tokens de papel e de estado criados depois deste guia:

| Token | Claro | Escuro | Uso |
| --- | --- | --- | --- |
| `cinza-900` | `#212121` | igual | cinza quase preto, neutro, base do `painel` no escuro |
| `painel` | `cinza-50` | `cinza-900` | fundo do cabeçalho e da barra lateral; no escuro fica um pouco mais claro que o fundo |
| `codigo-fundo` | `cinza-800` | igual | fundo do bloco de código, igual nos dois temas |
| `codigo-texto` | `cinza-50` | igual | texto do bloco de código, igual nos dois temas |
| `erro` | `#C4221A` | `#FF7A70` | texto e borda de campo com erro |
| `sucesso` | `verde-escuro` | `verde` | confirmação |
| `aviso` | `amarelo-escuro` | `amarelo` | atenção |

Um erro nunca é só cor: vem sempre com ícone e texto. O realce de sintaxe dentro do bloco de código usa `codigo-coral`, `codigo-azul`, `codigo-verde`, `codigo-roxo`, `codigo-amarelo`, `codigo-rosa` e `codigo-comentario`, tons ajustados para ler bem sobre `codigo-fundo`.

O tema escuro entra por `data-theme="dark"` no `<html>` e, sem escolha do usuário, segue `prefers-color-scheme`. Cada tema define `color-scheme`, para que barras de rolagem, autofill e controles do navegador acompanhem o tema.

Regras:
- Tom vivo nunca é cor de texto sobre branco. Para texto, use o tom escuro.
- Texto dentro de botão colorido usa o tom profundo da mesma cor, nunca branco nem preto puro. A exceção é o botão preto, com texto branco.
- No tema escuro, links e etiquetas usam o tom vivo.

## Tipografia

Três fontes, todas do Google Fonts:

- **Sora**, a principal: logo, títulos e botões, peso 600.
- **Inter**, a secundária: textos, menus, formulários e mensagens, pesos 400 a 600.
- **JetBrains Mono**, a terciária: código, docs, API e valores como cores.

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap">
```

Títulos levam espaçamento negativo entre letras, de -0.3px a -1.5px conforme o tamanho.

## Forma

Nada tem canto vivo. Botões e campos usam `raio-md`, cartões `raio-lg`, etiquetas e barras `raio-pilula`. Tudo é plano: sem gradiente, sem contorno nos personagens e sem sombra pesada.

## Movimento

Todas as animações usam curvas exponenciais, nunca lineares: `ease-expo-out` para entradas e cliques, `ease-expo-in-out` para trocas de estado e `ease-expo-in` para saídas.

## Interface

Nenhum texto da interface quebra em duas linhas. Se uma fileira não couber, ela rola na horizontal. Campos numéricos não têm setas de incremento: o usuário digita o número.

## Personagens

| Cor | Forma | Produto |
| --- | --- | --- |
| coral | balão | site, cluvino.com |
| azul | bolha | app, app.cluvino.com |
| verde | nuvem | docs, docs.cluvino.com |
| roxo | hexágono | API, api.cluvino.com |
| amarelo | pílula | CDN, cdn.cluvino.com |
| rosa | balão por enquanto | nenhum |
| preto | balão por enquanto | nenhum |

Qualquer forma pode ter qualquer cor. Formas: balão, bolha, nuvem, hexágono, pílula e triângulo. Os SVGs neutros de todas as combinações estão em `packages/ui/logo/svg`, com o nome `forma-cor.svg`. Os olhos são cápsulas brancas.

## Componentes

Os componentes ficam em `packages/ui` e saem por `packages/ui/index.ts`: `Logo` e `Personagem` em `logo/`, `Select` e os demais em `componentes/`, e as versões `.astro` em `astro/`. As cores vêm de `tokens/tokens.json`, que gera `tokens.css` e `tokens.ts` por `tokens/gerar.mjs`.

## Arquivos dos SVGs

Os SVGs ficam em `packages/ui/logo/svg`.

- `cluvino-balao.svg`: balão coral com olhos brancos. Uso padrão.
- `cluvino-balao-branco.svg`: balão branco com olhos coral, para fundo coral.

Para a versão preta em uma cor, use `balao-preto.svg`. O nome "cluvino" é texto na Sora 600, ao lado do balão.

Seis formas em sete cores, todas no tom vivo e sem expressão. O nome do arquivo é `forma-cor.svg`.

Formas: balão, bolha, nuvem, hexágono, pílula e triângulo. Cores: coral, azul, verde, roxo, amarelo, rosa e preto.

O personagem padrão de cada produto: balão coral no site, bolha azul no app, nuvem verde nas docs, hexágono roxo na API e pílula amarela na CDN.
