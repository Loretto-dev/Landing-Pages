<?php
/**
 * Plugin Name: atendeQR · Página de links
 * Description: Publica a página de links do cartão NFC em seudominio.com.br/links (fora do tema, sem Elementor), com o contato .vcf, prévia para WhatsApp e favicon da marca.
 * Version: 1.0.0
 * Author: AproximaBrasil
 * Text Domain: atendeqr-links
 * Requires at least: 5.6
 * Requires PHP: 7.2
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'ATQR_LINKS_FILE', __FILE__ );
define( 'ATQR_LINKS_OPT', 'atendeqr_links_slug' );
define( 'ATQR_LINKS_VAR', 'atendeqr_links' );

function atqr_links_slug() {
	$slug = trim( (string) get_option( ATQR_LINKS_OPT, 'links' ), '/' );
	return '' === $slug ? 'links' : $slug;
}

function atqr_links_url() {
	return home_url( '/' . atqr_links_slug() . '/' );
}

function atqr_links_vcf_url() {
	return home_url( '/' . atqr_links_slug() . '/contato.vcf' );
}

function atqr_links_rules() {
	$slug = preg_quote( atqr_links_slug(), '#' );
	add_rewrite_rule( '^' . $slug . '/?$', 'index.php?' . ATQR_LINKS_VAR . '=pagina', 'top' );
	add_rewrite_rule( '^' . $slug . '/contato\.vcf$', 'index.php?' . ATQR_LINKS_VAR . '=vcf', 'top' );
}
add_action( 'init', 'atqr_links_rules' );

add_filter( 'query_vars', function ( $vars ) {
	$vars[] = ATQR_LINKS_VAR;
	return $vars;
} );

add_action( 'template_redirect', function () {
	$what = get_query_var( ATQR_LINKS_VAR );
	if ( ! $what ) {
		return;
	}
	$dir = plugin_dir_path( ATQR_LINKS_FILE );

	if ( 'vcf' === $what ) {
		nocache_headers();
		header( 'Content-Type: text/vcard; charset=utf-8' );
		header( 'Content-Disposition: attachment; filename="contato.vcf"' );
		readfile( $dir . 'assets/contato.vcf' );
		exit;
	}

	$html  = file_get_contents( $dir . 'pagina.html' );
	$asset = plugins_url( 'assets/', ATQR_LINKS_FILE );
	$og    = '<meta property="og:type" content="profile">' . "\n"
		. '<meta property="og:url" content="' . esc_url( atqr_links_url() ) . '">' . "\n"
		. '<meta property="og:image" content="' . esc_url( $asset . 'og.png' ) . '">' . "\n"
		. '<meta property="og:image:width" content="1200">' . "\n"
		. '<meta property="og:image:height" content="630">' . "\n"
		. '<meta name="twitter:card" content="summary_large_image">' . "\n"
		. '<link rel="canonical" href="' . esc_url( atqr_links_url() ) . '">';
	$html  = str_replace(
		array( '<!--OG_EXTRA-->', '%%VCF_URL%%' ),
		array( $og, esc_url( atqr_links_vcf_url() ) ),
		$html
	);
	status_header( 200 );
	nocache_headers();
	header( 'Content-Type: text/html; charset=utf-8' );
	echo $html; // phpcs:ignore WordPress.Security.EscapeOutput -- página estática do próprio plugin.
	exit;
} );

/* Impede o WordPress de adicionar barra ou redirecionar o .vcf. */
add_filter( 'redirect_canonical', function ( $redirect ) {
	return get_query_var( ATQR_LINKS_VAR ) ? false : $redirect;
} );

register_activation_hook( __FILE__, function () {
	atqr_links_rules();
	flush_rewrite_rules();
	set_transient( 'atqr_links_ativado', 1, 60 );
} );

register_deactivation_hook( __FILE__, function () {
	global $wp_rewrite;
	foreach ( array_keys( (array) $wp_rewrite->extra_rules_top ) as $regex ) {
		if ( false !== strpos( $wp_rewrite->extra_rules_top[ $regex ], ATQR_LINKS_VAR . '=' ) ) {
			unset( $wp_rewrite->extra_rules_top[ $regex ] );
		}
	}
	flush_rewrite_rules();
} );

/* Ao trocar o endereço, refaz as regras na próxima carga. */
add_action( 'update_option_' . ATQR_LINKS_OPT, function () {
	update_option( 'atqr_links_flush', 1 );
} );
add_action( 'init', function () {
	if ( get_option( 'atqr_links_flush' ) ) {
		delete_option( 'atqr_links_flush' );
		flush_rewrite_rules();
	}
}, 99 );

add_action( 'admin_notices', function () {
	if ( ! get_transient( 'atqr_links_ativado' ) ) {
		return;
	}
	delete_transient( 'atqr_links_ativado' );
	printf(
		'<div class="notice notice-success is-dismissible"><p>%s <a href="%s" target="_blank" rel="noopener"><strong>%s</strong></a> · <a href="%s">%s</a></p></div>',
		esc_html__( 'Página de links publicada em', 'atendeqr-links' ),
		esc_url( atqr_links_url() ),
		esc_html( atqr_links_url() ),
		esc_url( admin_url( 'options-general.php?page=atendeqr-links' ) ),
		esc_html__( 'Trocar endereço', 'atendeqr-links' )
	);
} );

add_action( 'admin_menu', function () {
	add_options_page( 'Página de links', 'Página de links', 'manage_options', 'atendeqr-links', 'atqr_links_settings_page' );
} );

add_action( 'admin_init', function () {
	register_setting( 'atqr_links', ATQR_LINKS_OPT, array(
		'type'              => 'string',
		'default'           => 'links',
		'sanitize_callback' => function ( $v ) {
			$v = trim( sanitize_title_with_dashes( (string) $v ), '/' );
			return '' === $v ? 'links' : $v;
		},
	) );
} );

add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), function ( $links ) {
	array_unshift( $links, '<a href="' . esc_url( admin_url( 'options-general.php?page=atendeqr-links' ) ) . '">Configurações</a>' );
	return $links;
} );

function atqr_links_settings_page() {
	?>
	<div class="wrap">
		<h1>Página de links</h1>
		<form method="post" action="options.php">
			<?php settings_fields( 'atqr_links' ); ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><label for="atqr-slug">Endereço</label></th>
					<td>
						<code><?php echo esc_html( home_url( '/' ) ); ?></code>
						<input id="atqr-slug" name="<?php echo esc_attr( ATQR_LINKS_OPT ); ?>" type="text" class="regular-text" value="<?php echo esc_attr( atqr_links_slug() ); ?>">
						<p class="description">Use só letras minúsculas, números e hífen. Padrão: <code>links</code>.</p>
					</td>
				</tr>
			</table>
			<?php submit_button( 'Salvar endereço' ); ?>
		</form>
		<p>Página: <a href="<?php echo esc_url( atqr_links_url() ); ?>" target="_blank" rel="noopener"><?php echo esc_html( atqr_links_url() ); ?></a></p>
		<p>Contato (.vcf): <a href="<?php echo esc_url( atqr_links_vcf_url() ); ?>"><?php echo esc_html( atqr_links_vcf_url() ); ?></a></p>
		<p class="description">Se a página der erro 404 logo depois de trocar o endereço, abra Configurações › Links permanentes e clique em Salvar.</p>
	</div>
	<?php
}
