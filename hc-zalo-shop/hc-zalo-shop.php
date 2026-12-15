<?php
/**
 * Plugin Name: HC Zalo Shop API
 * Description: API cho Zalo Mini App "Home Care Shop": sản phẩm, đặt hàng vào WooCommerce, đơn của tôi, đổi token SĐT Zalo. Tắt plugin là gỡ xong.
 * Version: 1.3.0
 * Author: Home Care
 * Requires Plugins: woocommerce
 */

if (!defined('ABSPATH')) exit;

define('HCZS_VER', '1.3.0');
define('HCZS_NS', 'hc/v1');
define('HCZS_SOURCE', 'zalo-miniapp-shop');

require_once __DIR__ . '/webhook.php';
require_once __DIR__ . '/checkout.php';

/* ------------------------------------------------------------------ */
/* Cài đặt                                                             */
/* ------------------------------------------------------------------ */

// Tài khoản nhận: lấy tài khoản đầu tiên trong cài đặt "Chuyển khoản ngân hàng" của Woo, thiếu thì dùng cài đặt plugin
function hczs_bank() {
    $acc = null;
    foreach ((array) get_option('woocommerce_bacs_accounts') as $a) {
        if (!empty($a['account_number'])) { $acc = $a; break; }
    }
    $name = $acc ? $acc['bank_name'] : hczs_opt('bank');
    $code = function_exists('hc_vietqr_bank') ? hc_vietqr_bank($name) : '';
    return array(
        'bank'    => $name,
        'code'    => $code !== '' ? $code : strtoupper(hczs_opt('bin')),
        'account' => $acc ? $acc['account_number'] : hczs_opt('account'),
        'holder'  => $acc && !empty($acc['account_name']) ? $acc['account_name'] : hczs_opt('holder'),
    );
}

function hczs_opt($key) {
    $defaults = array(
        'secret'  => '',
        'notify'  => '',
        'banners' => '',
        'bank'    => '',
        'bin'     => '',
        'account' => '',
        'holder'  => '',
        'miniapp' => '',
        'ckey'    => '',
    );
    $all = get_option('hczs_settings', array());
    $v = isset($all[$key]) ? $all[$key] : '';
    return $v !== '' ? $v : (isset($defaults[$key]) ? $defaults[$key] : '');
}

/* ------------------------------------------------------------------ */
/* Định dạng sản phẩm                                                  */
/* ------------------------------------------------------------------ */

function hczs_img($attachment_id, $size = 'woocommerce_thumbnail') {
    if (!$attachment_id) return wc_placeholder_img_src($size);
    $src = wp_get_attachment_image_url($attachment_id, $size);
    return $src ? hczs_webp($src) : wc_placeholder_img_src($size);
}

// LiteSpeed đã tạo sẵn bản .webp cạnh ảnh gốc (nhẹ hơn ~10 lần): có thì dùng
function hczs_webp($url) {
    static $up = null;
    if ($up === null) $up = wp_get_upload_dir();
    if (strpos($url, $up['baseurl']) !== 0 || preg_match('/\.webp$/i', $url)) return $url;
    $file = $up['basedir'] . substr($url, strlen($up['baseurl']));
    return file_exists($file . '.webp') ? $url . '.webp' : $url;
}

// "Đã bán": dùng đúng số web đang hiện nếu plugin homecare-shop có hàm, nếu không lấy total_sales
function hczs_sold($p) {
    $n = (int) $p->get_total_sales();
    $out = apply_filters('hczs_sold', null, $p);
    if ($out !== null) return (string) $out;
    if ($n <= 0) return '';
    if (function_exists('hc_num')) return hc_num($n);
    if ($n >= 1000) return rtrim(rtrim(number_format($n / 1000, 1, ',', ''), '0'), ',') . 'k';
    return (string) $n;
}

function hczs_prices($p) {
    if ($p->is_type('variable')) {
        $min = (float) $p->get_variation_price('min', true);
        $max = (float) $p->get_variation_price('max', true);
        $reg = (float) $p->get_variation_regular_price('min', true);
        $off = 0;
        foreach ($p->get_children() as $vid) {
            $v = wc_get_product($vid);
            if (!$v || !$v->is_purchasable()) continue;
            $r = (float) $v->get_regular_price();
            $s = (float) $v->get_price();
            if ($r > 0 && $s < $r) $off = max($off, (int) round((1 - $s / $r) * 100));
        }
        return array($min, $reg, $max, $off);
    }
    $price = (float) $p->get_price();
    $reg = (float) $p->get_regular_price();
    $off = ($reg > 0 && $price < $reg) ? (int) round((1 - $price / $reg) * 100) : 0;
    return array($price, $reg, $price, $off);
}

function hczs_card($p) {
    list($price, $reg, $max, $off) = hczs_prices($p);
    if (function_exists('hc_flash_pct')) $off = hc_flash_pct($p);
    return array(
        'id'        => $p->get_id(),
        'name'      => $p->get_name(),
        'img'       => hczs_img($p->get_image_id()),
        'price'     => $price,
        'regular'   => $reg,
        'max_price' => $max,
        'off'       => $off,
        'sold'      => hczs_sold($p),
        'rating'    => (float) $p->get_average_rating(),
        'reviews'   => (int) $p->get_review_count(),
        'type'      => $p->is_type('variable') ? 'variable' : 'simple',
        'in_stock'  => $p->is_in_stock(),
    );
}

function hczs_cards($ids) {
    $out = array();
    foreach ($ids as $id) {
        $p = wc_get_product($id);
        if ($p && $p->get_status() === 'publish' && $p->is_visible()) $out[] = hczs_card($p);
    }
    return $out;
}

function hczs_clean_html($html) {
    $html = strip_shortcodes((string) $html);
    $html = preg_replace('#<(script|style)[^>]*>.*?</\1>#is', '', $html);
    $html = wpautop($html);
    // Bỏ style inline cho gọn, giữ cấu trúc
    $html = preg_replace('/\s(style|class|id|data-[a-z-]+)="[^"]*"/i', '', $html);
    return wp_kses_post($html);
}

/* ------------------------------------------------------------------ */
/* Zalo: token -> user id, token SĐT -> số điện thoại                  */
/* ------------------------------------------------------------------ */

function hczs_zalo_get($url, $headers) {
    $r = wp_remote_get($url, array('timeout' => 12, 'headers' => $headers));
    if (is_wp_error($r)) return null;
    $j = json_decode(wp_remote_retrieve_body($r), true);
    return is_array($j) ? $j : null;
}

// Trả về Zalo user id từ access token của Mini App (cache 1 giờ)
function hczs_uid(WP_REST_Request $req) {
    $token = trim((string) $req->get_header('x_zalo_token'));
    if ($token === '' || strlen($token) > 2000) return '';
    $ck = 'hczs_uid_' . md5($token);
    $uid = get_transient($ck);
    if ($uid) return $uid;
    $j = hczs_zalo_get('https://graph.zalo.me/v2.0/me?fields=id', array('access_token' => $token));
    $uid = ($j && !empty($j['id'])) ? preg_replace('/\D/', '', (string) $j['id']) : '';
    if ($uid) set_transient($ck, $uid, HOUR_IN_SECONDS);
    return $uid;
}

function hczs_rate($key, $max, $window) {
    $ck = 'hczs_rl_' . md5($key);
    $n = (int) get_transient($ck);
    if ($n >= $max) return false;
    set_transient($ck, $n + 1, $window);
    return true;
}

function hczs_ip() {
    return isset($_SERVER['REMOTE_ADDR']) ? sanitize_text_field(wp_unslash($_SERVER['REMOTE_ADDR'])) : '';
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

add_action('rest_api_init', function () {
    $pub = '__return_true';
    register_rest_route(HCZS_NS, '/za/home', array('methods' => 'GET', 'callback' => 'hczs_home', 'permission_callback' => $pub));
    register_rest_route(HCZS_NS, '/za/categories', array('methods' => 'GET', 'callback' => 'hczs_categories', 'permission_callback' => $pub));
    register_rest_route(HCZS_NS, '/za/products', array('methods' => 'GET', 'callback' => 'hczs_products', 'permission_callback' => $pub));
    register_rest_route(HCZS_NS, '/za/product/(?P<id>\d+)', array('methods' => 'GET', 'callback' => 'hczs_product', 'permission_callback' => $pub));
    register_rest_route(HCZS_NS, '/za/phone', array('methods' => 'POST', 'callback' => 'hczs_phone', 'permission_callback' => $pub));
    register_rest_route(HCZS_NS, '/za/order', array('methods' => 'POST', 'callback' => 'hczs_order', 'permission_callback' => $pub));
    register_rest_route(HCZS_NS, '/za/my-orders', array('methods' => 'GET', 'callback' => 'hczs_my_orders', 'permission_callback' => $pub));
    register_rest_route(HCZS_NS, '/za/profile', array('methods' => 'GET', 'callback' => 'hczs_profile', 'permission_callback' => $pub));
});

// Cho phép header X-Zalo-Token qua CORS
add_filter('rest_allowed_cors_headers', function ($h) {
    $h[] = 'X-Zalo-Token';
    return $h;
});

// Route công khai (sản phẩm, danh mục): cho LiteSpeed cache 10 phút, gắn tag để xóa khi sửa sản phẩm.
// Route có dữ liệu riêng của khách (đơn, SĐT, hồ sơ) và POST: không bao giờ cache.
add_filter('rest_pre_dispatch', function ($result, $server, $request) {
    $route = $request->get_route();
    if (strpos($route, '/' . HCZS_NS . '/za/') !== 0) return $result;
    $public = $request->get_method() === 'GET' && preg_match('#/za/(home|categories|products|product/\d+)$#', $route);
    if ($public) {
        do_action('litespeed_control_set_cacheable', 'hc zalo public');
        do_action('litespeed_control_set_ttl', 600);
        do_action('litespeed_tag_add', 'hczs');
        if (!headers_sent()) header('Cache-Control: public, max-age=120');
    } else {
        do_action('litespeed_control_set_nocache', 'hc zalo private');
        if (!headers_sent()) header('Cache-Control: no-store, max-age=0');
    }
    return $result;
}, 10, 3);

// Route công khai được cache chung cho mọi khách, nên CORS phải là "*" (không phụ thuộc Origin của người hỏi đầu tiên)
add_filter('rest_pre_serve_request', function ($served, $result, $request) {
    if ($request->get_method() === 'GET' && preg_match('#^/' . preg_quote(HCZS_NS, '#') . '/za/(home|categories|products|product/\d+)$#', $request->get_route()) && !headers_sent()) {
        header('Access-Control-Allow-Origin: *');
        header_remove('Access-Control-Allow-Credentials');
    }
    return $served;
}, 20, 3);

// Xóa cache khi sửa sản phẩm / danh mục
function hczs_flush() {
    global $wpdb;
    $wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '\\_transient\\_hczs\\_c\\_%' OR option_name LIKE '\\_transient\\_timeout\\_hczs\\_c\\_%'");
    update_option('hczs_cache_ver', time(), false);
    do_action('litespeed_purge', 'hczs');
}
add_action('woocommerce_update_product', 'hczs_flush');
add_action('woocommerce_new_product', 'hczs_flush');
add_action('woocommerce_save_product_variation', 'hczs_flush');
add_action('edited_product_cat', 'hczs_flush');
add_action('woocommerce_product_set_stock_status', 'hczs_flush');
add_action('update_option_hczs_settings', 'hczs_flush');
add_action('add_option_hczs_settings', 'hczs_flush');

function hczs_cached($key, $ttl, $fn) {
    $ck = 'hczs_c_' . md5($key . '|' . get_option('hczs_cache_ver', 0));
    $v = get_transient($ck);
    if ($v !== false) return $v;
    $v = call_user_func($fn);
    set_transient($ck, $v, $ttl);
    return $v;
}

/* ------------------------------------------------------------------ */

function hczs_cat_list() {
    $terms = get_terms(array('taxonomy' => 'product_cat', 'hide_empty' => true, 'orderby' => 'count', 'order' => 'DESC'));
    $out = array();
    if (is_wp_error($terms)) return $out;
    $default = (int) get_option('default_product_cat');
    foreach ($terms as $t) {
        if ($t->term_id === $default) continue;
        $thumb = (int) get_term_meta($t->term_id, 'thumbnail_id', true);
        $out[] = array(
            'id'    => $t->term_id,
            'name'  => $t->name,
            'slug'  => $t->slug,
            'img'   => $thumb ? hczs_img($thumb) : '',
            'count' => (int) $t->count,
        );
    }
    return $out;
}

function hczs_categories() {
    return rest_ensure_response(hczs_cached('cats', 10 * MINUTE_IN_SECONDS, 'hczs_cat_list'));
}

function hczs_home() {
    $data = hczs_cached('home', 5 * MINUTE_IN_SECONDS, function () {
        $banners = array();
        foreach (preg_split('/\r?\n/', (string) hczs_opt('banners')) as $line) {
            $parts = array_map('trim', explode('|', $line));
            if (!empty($parts[0]) && filter_var($parts[0], FILTER_VALIDATE_URL)) {
                $banners[] = array('img' => hczs_webp(esc_url_raw($parts[0])), 'link' => isset($parts[1]) ? sanitize_text_field($parts[1]) : '');
            }
        }
        $sale_ids = array_values(array_unique(array_map('intval', array_map(function ($id) {
            $p = wc_get_product($id);
            return ($p && $p->get_parent_id()) ? $p->get_parent_id() : $id;
        }, wc_get_product_ids_on_sale()))));
        $flash = array_slice(hczs_cards($sale_ids), 0, 12);
        $best = wc_get_products(array(
            'status' => 'publish', 'limit' => 10, 'orderby' => 'popularity',
            'visibility' => 'catalog', 'return' => 'ids',
        ));
        return array(
            'banners' => $banners,
            'flash'   => $flash,
            'best'    => hczs_cards($best),
            'cats'    => hczs_cat_list(),
        );
    });
    return rest_ensure_response($data);
}

function hczs_products(WP_REST_Request $req) {
    $page = max(1, (int) $req->get_param('page'));
    $cat  = sanitize_title((string) $req->get_param('cat'));
    $q    = sanitize_text_field((string) $req->get_param('q'));
    $sort = sanitize_key((string) $req->get_param('sort'));
    $sale = $req->get_param('sale') === '1';
    $key  = 'list|' . implode('|', array($page, $cat, $q, $sort, $sale ? 1 : 0));

    $data = hczs_cached($key, 5 * MINUTE_IN_SECONDS, function () use ($page, $cat, $q, $sort, $sale) {
        $args = array(
            'status' => 'publish', 'limit' => 10, 'page' => $page, 'paginate' => true,
            'visibility' => $q !== '' ? 'search' : 'catalog', 'return' => 'ids',
        );
        if ($cat !== '') $args['category'] = array($cat);
        if ($q !== '') $args['s'] = $q;
        if ($sale) {
            $ids = array_map(function ($id) {
                $p = wc_get_product($id);
                return ($p && $p->get_parent_id()) ? $p->get_parent_id() : $id;
            }, wc_get_product_ids_on_sale());
            $args['include'] = $ids ? array_values(array_unique($ids)) : array(0);
        }
        switch ($sort) {
            case 'new':        $args['orderby'] = 'date'; $args['order'] = 'DESC'; break;
            case 'price_asc':  $args['orderby'] = 'price'; $args['order'] = 'ASC'; break;
            case 'price_desc': $args['orderby'] = 'price'; $args['order'] = 'DESC'; break;
            default:           $args['orderby'] = 'popularity'; break;
        }
        $res = wc_get_products($args);
        return array('items' => hczs_cards($res->products), 'total' => (int) $res->total, 'pages' => (int) $res->max_num_pages);
    });
    return rest_ensure_response($data);
}

function hczs_product(WP_REST_Request $req) {
    $id = (int) $req['id'];
    $data = hczs_cached('p|' . $id, 5 * MINUTE_IN_SECONDS, function () use ($id) {
        $p = wc_get_product($id);
        if (!$p || $p->get_status() !== 'publish' || $p->get_parent_id()) return null;
        $d = hczs_card($p);

        $gallery = array(hczs_img($p->get_image_id(), 'woocommerce_single'));
        foreach ($p->get_gallery_image_ids() as $gid) $gallery[] = hczs_img($gid, 'woocommerce_single');
        $d['gallery'] = array_values(array_unique($gallery));
        $d['short'] = hczs_clean_html($p->get_short_description());
        $d['desc'] = hczs_clean_html($p->get_description());
        $d['link'] = get_permalink($id);
        $d['attributes'] = array();
        $d['variations'] = array();

        if ($p->is_type('variable')) {
            $labels = array(); // attribute key -> nhãn
            $names = array();  // attribute key -> slug -> tên hiển thị
            foreach ($p->get_variation_attributes() as $attr => $opts) {
                $label = wc_attribute_label($attr, $p);
                $key = 'attribute_' . sanitize_title($attr);
                $labels[$key] = $label;
                $names[$key] = array();
                $list = array();
                foreach ($opts as $o) {
                    $name = $o;
                    if (taxonomy_exists($attr)) {
                        $t = get_term_by('slug', $o, $attr);
                        if ($t) $name = $t->name;
                    }
                    $names[$key][$o] = $name;
                    $list[] = $name;
                }
                $d['attributes'][] = array('name' => $label, 'options' => $list);
            }
            foreach ($p->get_children() as $vid) {
                $v = wc_get_product($vid);
                if (!$v || $v->get_status() !== 'publish' || !$v->is_purchasable()) continue;
                $attrs = array();
                foreach ($v->get_variation_attributes() as $k => $val) {
                    if (!isset($labels[$k]) || $val === '') continue; // "" = bất kỳ
                    $attrs[$labels[$k]] = isset($names[$k][$val]) ? $names[$k][$val] : $val;
                }
                $d['variations'][] = array(
                    'id'       => $vid,
                    'attrs'    => (object) $attrs,
                    'price'    => (float) $v->get_price(),
                    'regular'  => (float) $v->get_regular_price(),
                    'img'      => $v->get_image_id() ? hczs_img($v->get_image_id(), 'woocommerce_single') : '',
                    'in_stock' => $v->is_in_stock(),
                );
            }
        }
        $d['related'] = hczs_cards(wc_get_related_products($id, 6));
        return $d;
    });
    if (!$data) return new WP_Error('not_found', 'Sản phẩm không còn bán', array('status' => 404));
    return rest_ensure_response($data);
}

/* ------------------------------------------------------------------ */

function hczs_phone(WP_REST_Request $req) {
    $code = trim((string) $req->get_param('code'));
    $token = trim((string) $req->get_header('x_zalo_token'));
    $secret = hczs_opt('secret');
    if ($code === '' || $token === '') return new WP_Error('bad', 'Thiếu thông tin', array('status' => 400));
    if ($secret === '') return new WP_Error('config', 'Chưa cấu hình Zalo secret', array('status' => 500));
    if (!hczs_rate('phone|' . hczs_ip(), 20, 10 * MINUTE_IN_SECONDS)) return new WP_Error('rate', 'Thử lại sau ít phút', array('status' => 429));

    $j = hczs_zalo_get('https://graph.zalo.me/v2.0/me/info', array(
        'access_token' => $token, 'code' => $code, 'secret_key' => $secret,
    ));
    $num = ($j && isset($j['data']['number'])) ? preg_replace('/\D/', '', (string) $j['data']['number']) : '';
    if ($num === '') return new WP_Error('zalo', 'Chưa lấy được số điện thoại', array('status' => 502));
    if (strpos($num, '84') === 0) $num = '0' . substr($num, 2);
    return rest_ensure_response(array('phone' => $num));
}

/* Chuỗi VietQR (chuẩn EMVCo) cho Zalo Checkout SDK: Payment.openCheckoutPopup cần chuỗi này, không phải link ảnh */
function hczs_bank_bin($code) {
    $map = array(
        'LPB' => '970449', 'VCB' => '970436', 'TCB' => '970407', 'MB' => '970422', 'ICB' => '970415', 'BIDV' => '970418',
        'VBA' => '970405', 'ACB' => '970416', 'VPB' => '970432', 'TPB' => '970423', 'HDB' => '970437', 'SHB' => '970443',
        'VIB' => '970441', 'SEAB' => '970440', 'OCB' => '970448', 'STB' => '970403', 'MSB' => '970426', 'EIB' => '970431',
    );
    $code = strtoupper(trim((string) $code));
    if (preg_match('/^\d{6}$/', $code)) return $code;
    return isset($map[$code]) ? $map[$code] : '';
}

function hczs_crc16($s) {
    $crc = 0xFFFF;
    for ($i = 0, $n = strlen($s); $i < $n; $i++) {
        $crc ^= ord($s[$i]) << 8;
        for ($j = 0; $j < 8; $j++) $crc = ($crc & 0x8000) ? (($crc << 1) ^ 0x1021) & 0xFFFF : ($crc << 1) & 0xFFFF;
    }
    return strtoupper(str_pad(dechex($crc), 4, '0', STR_PAD_LEFT));
}

function hczs_vietqr_payload($code, $account, $amount, $content) {
    $bin = hczs_bank_bin($code);
    $account = preg_replace('/[^0-9A-Za-z]/', '', (string) $account);
    if ($bin === '' || $account === '') return '';
    $f = function ($id, $v) { return $id . str_pad((string) strlen($v), 2, '0', STR_PAD_LEFT) . $v; };
    $bene = $f('00', $bin) . $f('01', $account);
    $mai = $f('00', 'A000000727') . $f('01', $bene) . $f('02', 'QRIBFTTA');
    $content = mb_substr(hczs_ascii($content), 0, 50);
    $p = $f('00', '01') . $f('01', '12') . $f('38', $mai) . $f('53', '704')
       . ($amount > 0 ? $f('54', (string) (int) round($amount)) : '') . $f('58', 'VN')
       . ($content !== '' ? $f('62', $f('08', $content)) : '') . '6304';
    return $p . hczs_crc16($p);
}

function hczs_ascii($s) {
    $s = remove_accents((string) $s);
    $s = preg_replace('/[^A-Za-z0-9 ]/', '', $s);
    return strtoupper(trim(preg_replace('/\s+/', ' ', $s)));
}

function hczs_order(WP_REST_Request $req) {
    $b = $req->get_json_params();
    if (!is_array($b)) return new WP_Error('bad', 'Dữ liệu không hợp lệ', array('status' => 400));

    $name    = sanitize_text_field(isset($b['name']) ? $b['name'] : '');
    $phone   = preg_replace('/\D/', '', isset($b['phone']) ? (string) $b['phone'] : '');
    $address = sanitize_textarea_field(isset($b['address']) ? $b['address'] : '');
    $note    = sanitize_textarea_field(isset($b['note']) ? $b['note'] : '');
    $payment = (isset($b['payment']) && $b['payment'] === 'bacs') ? 'bacs' : 'cod';
    $items   = isset($b['items']) && is_array($b['items']) ? array_slice($b['items'], 0, 30) : array();

    if (mb_strlen($name) < 2 || mb_strlen($name) > 80) return new WP_Error('bad', 'Vui lòng nhập họ tên', array('status' => 400));
    if (!preg_match('/^0(3|5|7|8|9)\d{8}$/', $phone)) return new WP_Error('bad', 'Số điện thoại chưa đúng', array('status' => 400));
    if (!$items) return new WP_Error('bad', 'Giỏ hàng trống', array('status' => 400));

    $ip = hczs_ip();
    if (!hczs_rate('order|' . $ip, 6, 30 * MINUTE_IN_SECONDS) || !hczs_rate('order|' . $phone, 4, 30 * MINUTE_IN_SECONDS)) {
        return new WP_Error('rate', 'Mẹ đặt nhiều đơn quá, vui lòng thử lại sau hoặc chat với Home Care', array('status' => 429));
    }
    // Chống bấm 2 lần: cùng SĐT + cùng giỏ trong 2 phút
    $dupe = 'hczs_dupe_' . md5($phone . wp_json_encode($items));
    if ($prev = get_transient($dupe)) return rest_ensure_response($prev);

    $uid = hczs_uid($req);

    try {
        $order = wc_create_order(array('status' => 'pending', 'created_via' => HCZS_SOURCE));
        if (is_wp_error($order)) throw new Exception('create');
        $added = 0;
        foreach ($items as $it) {
            $pid = isset($it['variation_id']) && (int) $it['variation_id'] ? (int) $it['variation_id'] : (int) (isset($it['id']) ? $it['id'] : 0);
            $qty = max(1, min(99, (int) (isset($it['qty']) ? $it['qty'] : 1)));
            $p = wc_get_product($pid);
            if (!$p || !$p->is_purchasable() || !$p->is_in_stock()) continue;
            $parent = $p->get_parent_id() ? wc_get_product($p->get_parent_id()) : $p;
            if (!$parent || $parent->get_status() !== 'publish') continue;
            if ($p->is_type('variable')) continue; // phải chọn biến thể
            $order->add_product($p, $qty);
            $added++;
        }
        if (!$added) {
            $order->delete(true);
            return new WP_Error('stock', 'Sản phẩm trong giỏ đã hết hàng hoặc ngừng bán', array('status' => 409));
        }

        $order->set_billing_first_name($name);
        $order->set_billing_phone($phone);
        $order->set_billing_address_1($address);
        $order->set_billing_country('VN');
        $order->set_shipping_first_name($name);
        $order->set_shipping_phone($phone);
        $order->set_shipping_address_1($address);
        $order->set_shipping_country('VN');
        $order->set_customer_note($note);
        $gws = WC()->payment_gateways() ? WC()->payment_gateways()->payment_gateways() : array();
        $order->set_payment_method($payment);
        $order->set_payment_method_title(isset($gws[$payment]) ? $gws[$payment]->get_title() : ($payment === 'bacs' ? 'Chuyển khoản ngân hàng' : 'Thanh toán khi nhận hàng'));
        $order->set_customer_ip_address($ip);
        $order->set_customer_user_agent('Zalo Mini App');
        $order->update_meta_data('_hc_source', HCZS_SOURCE);
        if ($uid) $order->update_meta_data('_hc_zalo_uid', $uid);
        $order->calculate_totals();
        $order->save();
        $order->add_order_note('Đơn từ Zalo Mini App "Home Care Shop". Phí ship: nhân viên gọi báo khách.' . ($address === '' ? ' Khách chưa điền địa chỉ, hỏi khi gọi.' : ''));
        // processing: Woo tự gửi email "Đơn hàng mới" cho admin và trừ tồn kho
        $order->update_status('processing');
    } catch (Exception $e) {
        return new WP_Error('order', 'Chưa tạo được đơn, vui lòng thử lại hoặc chat với Home Care', array('status' => 500));
    }

    $number = $order->get_order_number();
    $total = (float) $order->get_total();
    $res = array('id' => $order->get_id(), 'number' => $number, 'total' => $total, 'payment' => $payment);
    if ($payment === 'bacs') {
        $content = mb_substr(hczs_ascii($name), 0, 30) . ' CK ZALO ' . $number;
        $bk = hczs_bank();
        $res['bank'] = array(
            'bank'    => $bk['bank'],
            'code'    => strtolower($bk['code']),
            'account' => $bk['account'],
            'holder'  => $bk['holder'],
            'content' => $content,
            'payload' => hczs_vietqr_payload($bk['code'], $bk['account'], $total, $content),
            'qr'      => 'https://img.vietqr.io/image/' . rawurlencode($bk['code']) . '-' . rawurlencode($bk['account']) . '-compact2.png?' . http_build_query(array(
                'amount' => (int) round($total), 'addInfo' => $content, 'accountName' => $bk['holder'],
            )),
        );
    }
    $ck = hczs_ck_params($order);
    if ($ck) $res['checkout'] = $ck;
    set_transient($dupe, $res, 2 * MINUTE_IN_SECONDS);
    hczs_notify($order, $address);
    return rest_ensure_response($res);
}

function hczs_notify($order, $address) {
    $to = hczs_opt('notify');
    if (!is_email($to)) return;
    $lines = array();
    foreach ($order->get_items() as $item) $lines[] = '- ' . $item->get_name() . ' x' . $item->get_quantity() . ': ' . wp_strip_all_tags(wc_price($item->get_total()));
    $body = "Đơn mới từ Zalo Mini App Home Care Shop\n\n"
        . 'Mã đơn: #' . $order->get_order_number() . "\n"
        . 'Khách: ' . $order->get_billing_first_name() . ' - ' . $order->get_billing_phone() . "\n"
        . 'Địa chỉ: ' . ($address !== '' ? $address : '(chưa điền, hỏi khi gọi)') . "\n"
        . 'Thanh toán: ' . $order->get_payment_method_title() . "\n"
        . ($order->get_customer_note() ? 'Ghi chú: ' . $order->get_customer_note() . "\n" : '')
        . "\n" . implode("\n", $lines) . "\n\n"
        . 'Tổng tiền hàng: ' . wp_strip_all_tags(wc_price($order->get_total())) . " (chưa gồm ship, gọi báo khách)\n\n"
        . 'Xem đơn: ' . $order->get_edit_order_url();
    wp_mail($to, '[Zalo App] Đơn mới #' . $order->get_order_number() . ' - ' . $order->get_billing_first_name(), $body);
}

// Tìm đơn theo Zalo user ID bằng truy vấn trực tiếp postmeta.
// KHÔNG dùng meta_query của wc_get_orders: kho đơn kiểu cũ (không HPOS) bỏ qua nó và trả về TẤT CẢ đơn.
function hczs_order_ids_by_uid($uid, $limit = 30) {
    global $wpdb;
    $uid = preg_replace('/\D/', '', (string) $uid);
    if ($uid === '') return array();
    $ids = $wpdb->get_col($wpdb->prepare(
        "SELECT pm.post_id FROM {$wpdb->postmeta} pm JOIN {$wpdb->posts} p ON p.ID = pm.post_id
         WHERE pm.meta_key = '_hc_zalo_uid' AND pm.meta_value = %s AND p.post_type = 'shop_order'
         ORDER BY p.post_date DESC LIMIT %d", $uid, max(1, (int) $limit)));
    return array_map('intval', $ids);
}

function hczs_orders_of($uid, $limit) {
    $out = array();
    foreach (hczs_order_ids_by_uid($uid, $limit) as $id) {
        $o = wc_get_order($id);
        // Kiểm tra lại lần nữa cho chắc
        if ($o && (string) $o->get_meta('_hc_zalo_uid') === (string) $uid) $out[] = $o;
    }
    return $out;
}

function hczs_my_orders(WP_REST_Request $req) {
    $uid = hczs_uid($req);
    if (!$uid) return new WP_Error('auth', 'Mở app trong Zalo để xem đơn hàng', array('status' => 401));
    $out = array();
    foreach (hczs_orders_of($uid, 30) as $o) {
        $items = array();
        foreach ($o->get_items() as $it) {
            $p = $it->get_product();
            $items[] = array('name' => $it->get_name(), 'qty' => $it->get_quantity(), 'img' => $p ? hczs_img($p->get_image_id() ? $p->get_image_id() : ($p->get_parent_id() ? get_post_thumbnail_id($p->get_parent_id()) : 0)) : wc_placeholder_img_src());
        }
        $out[] = array(
            'id'           => $o->get_id(),
            'number'       => $o->get_order_number(),
            'date'         => $o->get_date_created() ? $o->get_date_created()->date_i18n('d/m/Y H:i') : '',
            'status'       => $o->get_status(),
            'status_label' => wc_get_order_status_name($o->get_status()),
            'total'        => (float) $o->get_total(),
            'payment'      => $o->get_payment_method_title(),
            'items'        => $items,
        );
    }
    return rest_ensure_response(array('items' => $out));
}

function hczs_profile(WP_REST_Request $req) {
    $uid = hczs_uid($req);
    if (!$uid) return rest_ensure_response(null);
    $o = hczs_orders_of($uid, 1);
    if (!$o) return rest_ensure_response(null);
    $o = $o[0];
    return rest_ensure_response(array(
        'name' => $o->get_billing_first_name(), 'phone' => $o->get_billing_phone(), 'address' => $o->get_billing_address_1(),
    ));
}

/* ------------------------------------------------------------------ */
/* Admin: trang cài đặt + cột "Nguồn" trong danh sách đơn              */
/* ------------------------------------------------------------------ */

add_action('admin_menu', function () {
    add_submenu_page('woocommerce', 'Zalo Mini App', 'Zalo Mini App', 'manage_woocommerce', 'hczs', 'hczs_admin_page');
});

add_action('admin_init', function () {
    register_setting('hczs', 'hczs_settings', array('sanitize_callback' => function ($v) {
        $v = is_array($v) ? $v : array();
        $old = get_option('hczs_settings', array());
        $out = array();
        foreach (array('notify', 'bank', 'bin', 'account', 'holder', 'miniapp') as $k) $out[$k] = sanitize_text_field(isset($v[$k]) ? $v[$k] : '');
        $out['banners'] = sanitize_textarea_field(isset($v['banners']) ? $v['banners'] : '');
        // Ô secret để trống = giữ secret cũ
        $out['secret'] = !empty($v['secret']) ? sanitize_text_field($v['secret']) : (isset($old['secret']) ? $old['secret'] : '');
        $out['apikey'] = !empty($v['apikey']) ? sanitize_text_field($v['apikey']) : (isset($old['apikey']) ? $old['apikey'] : '');
        $out['ckey'] = !empty($v['ckey']) ? sanitize_text_field($v['ckey']) : (isset($old['ckey']) ? $old['ckey'] : '');
        return $out;
    }));
});

function hczs_admin_page() {
    $s = get_option('hczs_settings', array());
    $f = function ($k) use ($s) { return esc_attr(isset($s[$k]) ? $s[$k] : ''); };
    global $wpdb;
    $count = (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$wpdb->postmeta} WHERE meta_key = '_hc_source' AND meta_value = %s", HCZS_SOURCE));
    ?>
    <div class="wrap">
        <h1>Zalo Mini App: Home Care Shop</h1>
        <p>Đơn từ app: <b><?php echo (int) $count; ?></b> (lọc trong danh sách đơn theo cột "Nguồn"). API: <code><?php echo esc_html(rest_url(HCZS_NS . '/za/home')); ?></code></p>
        <form method="post" action="options.php">
            <?php settings_fields('hczs'); ?>
            <table class="form-table" role="presentation">
                <tr><th>Zalo App Secret key</th><td>
                    <input type="password" name="hczs_settings[secret]" value="" class="regular-text" autocomplete="off" placeholder="<?php echo !empty($s['secret']) ? 'Đã lưu (để trống = giữ nguyên)' : 'Dán Secret key của Zalo App'; ?>">
                    <p class="description">Lấy ở developers.zalo.me → app "Home Care Đo Khách OA" → Cài đặt. Dùng để đổi token thành số điện thoại khách.</p>
                </td></tr>
                <tr><th>Zalo App API Key (Open APIs)</th><td>
                    <input type="password" name="hczs_settings[apikey]" value="" class="regular-text" autocomplete="off" placeholder="<?php echo !empty($s['apikey']) ? 'Đã lưu (để trống = giữ nguyên)' : 'Dán API Key ở mục Open APIS'; ?>">
                    <p class="description">Dùng để kiểm tra chữ ký webhook. Webhook URL khai ở Open APIS: <code><?php echo esc_html(rest_url(HCZS_NS . '/za/webhook')); ?></code></p>
                    <?php $wl = get_option('hczs_webhook_log', array()); if ($wl) { echo '<p class="description">Sự kiện gần nhất:</p><ul style="margin:4px 0 0 16px;list-style:disc">'; foreach (array_slice($wl, 0, 5) as $r) echo '<li>' . esc_html($r['time'] . ' · ' . $r['event'] . ' · chữ ký: ' . $r['sig']) . '</li>'; echo '</ul>'; } ?>
                </td></tr>
                <tr><th>Checkout SDK Private key</th><td>
                    <input type="password" name="hczs_settings[ckey]" value="" class="regular-text" autocomplete="off" placeholder="<?php echo !empty($s['ckey']) ? 'Đã lưu (để trống = giữ nguyên)' : 'Dán Private key của Checkout SDK'; ?>">
                    <p class="description">Lấy ở miniapp.zaloplatforms.com → Mini App → Checkout SDK → Cấu hình chung. Notify Url (cả COD và Chuyển khoản): <code><?php echo esc_html(rest_url(HCZS_NS . '/za/ck-notify')); ?></code>. Đơn đổi sang Hoàn thành = báo Zalo thanh toán thành công, Đã hủy = thất bại.</p>
                    <?php $cl = get_option('hczs_ck_log', array()); if ($cl) { echo '<ul style="margin:4px 0 0 16px;list-style:disc">'; foreach (array_slice($cl, 0, 6) as $r) echo '<li>' . esc_html($r['time'] . ' · ' . $r['msg']) . '</li>'; echo '</ul>'; } ?>
                </td></tr>
                <tr><th>Zalo Mini App ID</th><td><input name="hczs_settings[miniapp]" value="<?php echo $f('miniapp'); ?>" class="regular-text" placeholder="ID Mini App">
                    <p class="description">Webhook chỉ xử lý sự kiện của đúng Mini App này.</p></td></tr>
                <tr><th>Email nhận báo đơn</th><td><input type="email" name="hczs_settings[notify]" value="<?php echo $f('notify'); ?>" class="regular-text" placeholder="email@congty.vn"></td></tr>
                <tr><th>Banner trang chủ app</th><td>
                    <textarea name="hczs_settings[banners]" rows="5" class="large-text code" placeholder="https://.../banner1.jpg | product:15012&#10;https://.../banner2.jpg | cat:cham-soc-toc"><?php echo esc_textarea(isset($s['banners']) ? $s['banners'] : ''); ?></textarea>
                    <p class="description">Mỗi dòng 1 banner: <code>link ảnh | product:ID</code> hoặc <code>link ảnh | cat:slug-danh-muc</code> hoặc <code>link ảnh | sale</code> (mở Flash Sale). Ảnh tỉ lệ 16:7 (VD 1200×525).</p>
                </td></tr>
                <tr><th>Chuyển khoản</th><td>
                    <p><input name="hczs_settings[bank]" value="<?php echo $f('bank'); ?>" class="regular-text" placeholder="Tên ngân hàng"> Ngân hàng</p>
                    <p><input name="hczs_settings[bin]" value="<?php echo $f('bin'); ?>" class="small-text" placeholder="VD: VCB"> Mã ngân hàng VietQR (dùng khi không tự nhận ra từ tên ngân hàng)</p>
                    <p><input name="hczs_settings[account]" value="<?php echo $f('account'); ?>" class="regular-text" placeholder="Số tài khoản"> Số tài khoản</p>
                    <p><input name="hczs_settings[holder]" value="<?php echo $f('holder'); ?>" class="regular-text" placeholder="TÊN CHỦ TÀI KHOẢN"> Chủ tài khoản</p>
                    <p class="description">App lấy tài khoản trong WooCommerce → Cài đặt → Thanh toán → Chuyển khoản ngân hàng (giống trang cảm ơn trên web). Các ô này chỉ dùng khi ở đó trống.</p>
                </td></tr>
            </table>
            <?php submit_button('Lưu'); ?>
        </form>
    </div>
    <?php
}

function hczs_col_add($cols) {
    $new = array();
    foreach ($cols as $k => $v) {
        $new[$k] = $v;
        if ($k === 'order_status') $new['hczs_source'] = 'Nguồn';
    }
    if (!isset($new['hczs_source'])) $new['hczs_source'] = 'Nguồn';
    return $new;
}
function hczs_col_show($col, $order) {
    if ($col !== 'hczs_source') return;
    $o = is_object($order) ? $order : wc_get_order($order);
    if ($o && $o->get_meta('_hc_source') === HCZS_SOURCE) {
        echo '<span style="background:#e6f6f9;color:#1e8698;border-radius:4px;padding:2px 6px;font-weight:600">Zalo App</span>';
    }
}
add_filter('manage_woocommerce_page_wc-orders_columns', 'hczs_col_add');
add_action('manage_woocommerce_page_wc-orders_custom_column', 'hczs_col_show', 10, 2);
add_filter('manage_edit-shop_order_columns', 'hczs_col_add');
add_action('manage_shop_order_posts_custom_column', function ($col, $post_id) { hczs_col_show($col, $post_id); }, 10, 2);
