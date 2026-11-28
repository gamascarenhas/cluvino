=== Cluvino ===
Contributors: cluvino
Tags: mascote, animação, woocommerce, conversão, chat
Requires at least: 6.3
Tested up to: 7.1
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Um mascote animado no canto do seu site, que comemora as compras e reage ao carrinho.

== Description ==

O Cluvino é um mascote animado que fica num canto do site e reage ao que o visitante faz: comemora a compra, fica feliz com o carrinho e triste com o erro de pagamento.

* Cole o ID do site e pronto: o script entra em todas as páginas, sem travar o carregamento.
* Com o WooCommerce ativo, ele avisa a compra na página de pedido recebido e o produto no carrinho, pela dataLayer, sem duplicar o que outro plugin do Google Analytics 4 já publica.
* Na dataLayer vai só o nome do evento e os valores da compra (total e moeda). Nenhum dado do comprador.
* Não usa cookies e não guarda nada do visitante.

Monte o seu Cluvino em https://app.cluvino.com.

== Installation ==

1. Envie o arquivo cluvino.zip em Plugins > Adicionar novo > Enviar plugin, e ative.
2. Em Configurações > Cluvino, cole o ID do site (aba Instalar do app).
3. Salve. O Cluvino aparece no canto do site.

== Frequently Asked Questions ==

= Onde acho o ID do site? =

No app do Cluvino, na aba Instalar do seu site. Ele tem 8 letras e números, como k7m2qx9a.

= Preciso do WooCommerce? =

Não. Sem ele, o Cluvino aparece e reage aos eventos que você configurar no app.

== Changelog ==

= 1.0.0 =
* Primeira versão: tela de ajustes, script em todas as páginas e eventos do WooCommerce.
