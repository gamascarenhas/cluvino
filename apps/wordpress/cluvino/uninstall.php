<?php
/* Ao apagar o plugin, apaga também o ID do site salvo. */
defined( 'WP_UNINSTALL_PLUGIN' ) || exit;
delete_option( 'cluvino_site_id' );
