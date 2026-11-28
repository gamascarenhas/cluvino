# Segurança do Cluvino

O Cluvino roda dentro do site de muitas empresas ao mesmo tempo. Uma falha nossa vira falha em todos os clientes. Por isso levamos cada relato a sério.

## Como relatar uma falha

**Não abra uma issue pública.** Use o relato privado do GitHub:

1. Abra a aba **Security** deste repositório.
2. Clique em **Report a vulnerability**.
3. Descreva a falha, os passos para reproduzir e o impacto que você espera.

Só nós e você vemos o relato. Respondemos em até 3 dias úteis.

## O que acontece depois

- Confirmamos o recebimento e avaliamos a gravidade.
- Corrigimos e publicamos a correção. Em falhas no `cluvino.js`, a correção sai primeiro no CDN.
- Avisamos você antes de publicar os detalhes e damos o crédito, se você quiser.

## O que está no escopo

- O `cluvino.js` e o `cluvino-teste.js` servidos em `cdn.cluvino.com`.
- A API em `api.cluvino.com` e em `app.cluvino.com/api`.
- O app em `app.cluvino.com`, o site e a documentação.
- O plugin de WordPress e WooCommerce deste repositório.
- O pipeline de publicação (GitHub Actions) e as dependências.

## Por favor, não

- Não faça testes que derrubem o serviço (negação de serviço).
- Não acesse, altere nem apague dados de outros clientes. Use só contas suas.
- Não faça engenharia social com a equipe ou com clientes.
