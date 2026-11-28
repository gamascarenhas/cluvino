<?php
/**
 * Plugin Name:       Cluvino
 * Plugin URI:        https://cluvino.com
 * Description:       Coloca o Cluvino, o mascote animado, em todas as páginas do site. Com o WooCommerce, ele comemora as compras e o carrinho sozinho.
 * Version:           1.0.0
 * Requires at least: 6.3
 * Requires PHP:      7.4
 * Author:            Cluvino
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       cluvino
 */

defined( 'ABSPATH' ) || exit;

/* Endereço do CDN. Para testes, defina CLUVINO_CDN no wp-config.php. */
if ( ! defined( 'CLUVINO_CDN' ) ) {
	define( 'CLUVINO_CDN', 'https://cdn.cluvino.com' );
}

/**
 * ID do site: 8 caracteres de um alfabeto sem letras parecidas, como k7m2qx9a.
 * POR QUE: só um ID nesse formato vai para a página; nada que alguém digitar vira HTML ou script.
 */
function cluvino_id_valido( $id ) {
	return is_string( $id ) && 1 === preg_match( '/^[23456789abcdefghjkmnpqrstuvwxyz]{8}$/', $id );
}

function cluvino_id() {
	$id = get_option( 'cluvino_site_id', '' );
	return cluvino_id_valido( $id ) ? $id : '';
}

/* ---------- Tela de ajustes: Configurações > Cluvino ---------- */

add_action( 'admin_menu', function () {
	add_options_page( 'Cluvino', 'Cluvino', 'manage_options', 'cluvino', 'cluvino_tela_ajustes' );
} );

add_action( 'admin_init', function () {
	register_setting( 'cluvino', 'cluvino_site_id', array(
		'type'              => 'string',
		'sanitize_callback' => 'cluvino_limpar_id',
		'default'           => '',
		'show_in_rest'      => false,
	) );
} );

/** Valida o ID antes de salvar; um ID inválido não substitui o que já estava salvo. */
function cluvino_limpar_id( $valor ) {
	$valor = strtolower( trim( sanitize_text_field( (string) $valor ) ) );
	if ( '' === $valor ) {
		return '';
	}
	if ( ! cluvino_id_valido( $valor ) ) {
		add_settings_error( 'cluvino_site_id', 'cluvino-id-invalido', 'O ID do site tem 8 letras e números, como k7m2qx9a. Copie da aba Instalar do app.' );
		return get_option( 'cluvino_site_id', '' );
	}
	return $valor;
}

/**
 * POR QUE: o formulário vai para options.php, que confere o nonce (settings_fields) e a permissão
 * manage_options antes de salvar. Sem isso, outro site poderia trocar o ID por CSRF.
 */
function cluvino_tela_ajustes() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	?>
	<div class="wrap">
		<h1>Cluvino</h1>
		<form method="post" action="options.php">
			<?php settings_fields( 'cluvino' ); ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><label for="cluvino_site_id">ID do site</label></th>
					<td>
						<input name="cluvino_site_id" id="cluvino_site_id" type="text" class="regular-text" maxlength="8"
							autocomplete="off" spellcheck="false" value="<?php echo esc_attr( cluvino_id() ); ?>">
						<p class="description">Está na aba Instalar do app, como k7m2qx9a. Sem ID, o Cluvino não aparece.</p>
					</td>
				</tr>
			</table>
			<?php submit_button( 'Salvar' ); ?>
		</form>
	</div>
	<?php
}

/* ---------- O script em todas as páginas, só quando houver ID ---------- */

add_action( 'wp_enqueue_scripts', function () {
	if ( ! cluvino_id() ) {
		return;
	}
	wp_register_script( 'cluvino', esc_url_raw( CLUVINO_CDN . '/v1/cluvino.js' ), array(), null, array( 'in_footer' => true, 'strategy' => 'async' ) );
	wp_add_inline_script( 'cluvino', 'window.cluvino=window.cluvino||function(){(cluvino.q=cluvino.q||[]).push(arguments)};', 'before' );
	wp_enqueue_script( 'cluvino' );
} );

add_filter( 'script_loader_tag', function ( $tag, $handle ) {
	if ( 'cluvino' !== $handle || ! cluvino_id() ) {
		return $tag;
	}
	return str_replace( ' src=', ' data-site="' . esc_attr( cluvino_id() ) . '" src=', $tag );
}, 10, 2 );

/* ---------- WooCommerce: compra e carrinho pela dataLayer ---------- */

/* Produto no carrinho por formulário (a página recarrega): avisa na próxima página. Pelo AJAX, avisa na hora. */
add_action( 'woocommerce_add_to_cart', function () {
	if ( ! wp_doing_ajax() && function_exists( 'WC' ) && WC()->session ) {
		WC()->session->set( 'cluvino_carrinho', 1 );
	}
} );

/**
 * POR QUE: na dataLayer vai só o nome do evento e os valores da compra (total e moeda). Nada do comprador:
 * nome, e-mail, endereço ou itens ficam de fora (LGPD).
 */
add_action( 'wp_footer', function () {
	if ( ! cluvino_id() || ! function_exists( 'WC' ) ) {
		return;
	}
	$eventos = array();
	if ( WC()->session && WC()->session->get( 'cluvino_carrinho' ) ) {
		$eventos[] = array( 'event' => 'add_to_cart' );
		WC()->session->set( 'cluvino_carrinho', null );
	}
	if ( function_exists( 'is_order_received_page' ) && is_order_received_page() ) {
		global $wp;
		$pedido = wc_get_order( absint( isset( $wp->query_vars['order-received'] ) ? $wp->query_vars['order-received'] : 0 ) );
		$chave  = isset( $_GET['key'] ) ? sanitize_text_field( wp_unslash( $_GET['key'] ) ) : '';
		if ( $pedido && $pedido->key_is_valid( $chave ) && ! $pedido->get_meta( '_cluvino_avisado' ) ) {
			$eventos[] = array(
				'event'     => 'purchase',
				'ecommerce' => array( 'value' => (float) $pedido->get_total(), 'currency' => $pedido->get_currency() ),
			);
			// recarregar a página de obrigado não comemora de novo
			$pedido->update_meta_data( '_cluvino_avisado', 1 );
			$pedido->save();
		}
	}
	$js = 'window.dataLayer=window.dataLayer||[];(function(eventos){'
		// sem duplicar: se outro plugin do GA4 já publicou o mesmo evento nesta página, não publica de novo
		. 'function ja(n,de){for(var i=de||0;i<dataLayer.length;i++){var e=dataLayer[i];if(e&&(e.event===n||(e[0]==="event"&&e[1]===n)))return true}return false}'
		. 'window.addEventListener("load",function(){eventos.forEach(function(e){if(!ja(e.event))dataLayer.push(e)})});'
		. 'if(window.jQuery){jQuery(document.body).on("added_to_cart",function(){var de=dataLayer.length;setTimeout(function(){if(!ja("add_to_cart",de))dataLayer.push({event:"add_to_cart"})},300)})}'
		. '})(' . wp_json_encode( $eventos ) . ');';
	wp_print_inline_script_tag( $js );
}, 20 );
