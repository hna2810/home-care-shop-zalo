<?php
/**
 * Zalo Checkout SDK cho đơn từ Mini App (COD và Chuyển khoản).
 *
 * 1. /za/order trả kèm tham số CheckoutSDK.createOrder đã ký mac (khóa không bao giờ xuống app).
 * 2. App gọi createOrder → nhận orderId của Zalo → POST /za/ck-bind để gắn vào đơn Woo.
 * 3. Zalo POST /za/ck-notify khi khách chọn COD/BANK: kiểm mac, trả returnCode 1.
 * 4. Đơn Woo đổi trạng thái → báo Zalo (updateOrderStatus):
 *    Hoàn thành = 1 (thành công), Đã hủy/Thất bại = -1, Đã hoàn tiền = 2.
 *    Chuyển khoản đã nhận tiền nhưng chưa giao: dùng thao tác đơn "Zalo Checkout: đã thanh toán".
 */

if (!defined('ABSPATH')) exit;

define('HCZS_CK_API', 'https://payment-mini.zalo.me/api/transaction/');

function hczs_ck_key() { return (string) hczs_opt('ckey'); }
function hczs_ck_app() { return preg_replace('/\D/', '', (string) hczs_opt('miniapp')); }
function hczs_ck_mac($data) { return hash_hmac('sha256', $data, hczs_ck_key()); }
function hczs_ck_method($order) { return $order->get_payment_method() === 'bacs' ? 'BANK' : 'COD'; }

function hczs_ck_log($msg) {
    $log = get_option('hczs_ck_log', array());
    array_unshift($log, array('time' => current_time('mysql'), 'msg' => $msg));
    update_option('hczs_ck_log', array_slice($log, 0, 30), false);
}

// Tham số cho CheckoutSDK.createOrder + mac. mac = HmacSHA256(privateKey, "amount=..&desc=..&extradata=..&item=..&method=..")
function hczs_ck_params($order) {
    if (hczs_ck_key() === '' || hczs_ck_app() === '') return null;
    $items = array();
    foreach ($order->get_items() as $it) {
        $items[] = array('id' => (string) ($it->get_variation_id() ? $it->get_variation_id() : $it->get_product_id()), 'amount' => (int) round($it->get_total()));
    }
    // Chỉ ký tự ASCII trong item/extradata để JSON.stringify phía Zalo ra đúng chuỗi như PHP
    $p = array(
        'amount'    => (int) round($order->get_total()),
        'desc'      => 'Thanh toán đơn #' . $order->get_order_number() . ' Home Care Shop',
        'extradata' => wp_json_encode(array('wooId' => (string) $order->get_id(), 'number' => (string) $order->get_order_number())),
        'item'      => $items,
        'method'    => wp_json_encode(array('id' => hczs_ck_method($order), 'isCustom' => false)),
    );
    ksort($p);
    $parts = array();
    foreach ($p as $k => $v) $parts[] = $k . '=' . (is_array($v) ? wp_json_encode($v, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) : $v);
    $p['mac'] = hczs_ck_mac(implode('&', $parts));
    return $p;
}

// Hỏi Zalo trạng thái 1 orderId (để lấy extradata → đơn Woo)
function hczs_ck_status($zid) {
    $app = hczs_ck_app();
    $mac = hczs_ck_mac('appId=' . $app . '&orderId=' . $zid . '&privateKey=' . hczs_ck_key());
    $r = wp_remote_get(HCZS_CK_API . 'get-status?' . http_build_query(array('orderId' => $zid, 'appId' => $app, 'mac' => $mac)), array('timeout' => 10));
    if (is_wp_error($r)) return null;
    $j = json_decode(wp_remote_retrieve_body($r), true);
    if (!is_array($j)) return null;
    return isset($j['data']) && is_array($j['data']) ? $j['data'] : $j;
}

function hczs_ck_woo_id_from($st) {
    if (!$st || empty($st['extradata'])) return 0;
    $x = $st['extradata'];
    if (is_string($x)) {
        $d = json_decode($x, true);
        if (!is_array($d)) $d = json_decode(rawurldecode($x), true);
        $x = $d;
    }
    return is_array($x) && !empty($x['wooId']) ? (int) $x['wooId'] : 0;
}

// Đơn Woo đã gắn orderId Zalo (truy vấn trực tiếp: meta_query của wc_get_orders bị bỏ qua trên site này)
function hczs_ck_find($zid) {
    global $wpdb;
    $id = $wpdb->get_var($wpdb->prepare(
        "SELECT pm.post_id FROM {$wpdb->postmeta} pm JOIN {$wpdb->posts} p ON p.ID = pm.post_id
         WHERE pm.meta_key = '_hc_ck_order' AND pm.meta_value = %s AND p.post_type = 'shop_order' LIMIT 1", (string) $zid));
    return $id ? wc_get_order((int) $id) : null;
}

function hczs_ck_attach($order, $zid, $how) {
    if (!$order || (string) $order->get_meta('_hc_source') !== HCZS_SOURCE) return false;
    $cur = (string) $order->get_meta('_hc_ck_order');
    if ($cur === $zid) return true;
    if ($cur !== '') return false;
    $order->update_meta_data('_hc_ck_order', $zid);
    $order->update_meta_data('_hc_ck_method', hczs_ck_method($order));
    $order->save();
    $order->add_order_note('Zalo Checkout SDK: mã giao dịch ' . $zid . ' (' . hczs_ck_method($order) . ', ' . $how . '). Đổi đơn sang Hoàn thành = báo Zalo thanh toán thành công; Đã hủy = thất bại.');
    // Đơn đã kết thúc trước khi kịp gắn thì báo luôn
    hczs_ck_sync($order, $order->get_status());
    return true;
}

/* App gửi orderId vừa tạo */
function hczs_ck_bind(WP_REST_Request $req) {
    $b = $req->get_json_params();
    $id = isset($b['id']) ? (int) $b['id'] : 0;
    $zid = isset($b['orderId']) ? preg_replace('/[^0-9A-Za-z_\-]/', '', (string) $b['orderId']) : '';
    if (!$id || $zid === '' || strlen($zid) > 64) return new WP_Error('bad', 'Thiếu thông tin', array('status' => 400));
    if (!hczs_rate('ckbind|' . hczs_ip(), 20, HOUR_IN_SECONDS)) return new WP_Error('rate', 'Thử lại sau', array('status' => 429));
    $order = wc_get_order($id);
    if (!$order || (string) $order->get_meta('_hc_source') !== HCZS_SOURCE) return new WP_Error('bad', 'Không thấy đơn', array('status' => 404));
    if (time() - $order->get_date_created()->getTimestamp() > 2 * HOUR_IN_SECONDS) return new WP_Error('bad', 'Đơn quá cũ', array('status' => 400));
    $uid = hczs_uid($req);
    $owner = (string) $order->get_meta('_hc_zalo_uid');
    if ($owner !== '' && $uid !== '' && $owner !== $uid) return new WP_Error('bad', 'Không phải đơn của bạn', array('status' => 403));
    // Đối chiếu với Zalo nếu hỏi được: extradata phải chỉ đúng đơn này
    $st = hczs_ck_status($zid);
    $woo = hczs_ck_woo_id_from($st);
    if ($woo && $woo !== $id) return new WP_Error('bad', 'Mã giao dịch không khớp', array('status' => 400));
    $ok = hczs_ck_attach($order, $zid, 'app');
    return rest_ensure_response(array('ok' => $ok));
}

/* Zalo gọi khi khách chọn COD/BANK. Chữ ký: HmacSHA256(privateKey, "appId=..&orderId=..&method=..") */
function hczs_ck_notify(WP_REST_Request $req) {
    $b = $req->get_json_params();
    if (!is_array($b)) $b = $req->get_body_params();
    $d = isset($b['data']) ? $b['data'] : array();
    if (is_string($d)) $d = json_decode($d, true);
    $mac = isset($b['mac']) ? (string) $b['mac'] : '';
    if (!is_array($d) || hczs_ck_key() === '') return rest_ensure_response(array('returnCode' => -1, 'returnMessage' => 'invalid'));
    $app = isset($d['appId']) ? (string) $d['appId'] : '';
    $zid = isset($d['orderId']) ? (string) $d['orderId'] : '';
    $method = isset($d['method']) ? (string) $d['method'] : '';
    if (isset($d['resultCode'])) {
        // Callback kết quả giao dịch: appId&amount&description&orderId&message&resultCode&transId
        $v = function ($k) use ($d) { return isset($d[$k]) ? (string) $d[$k] : ''; };
        $calc = hczs_ck_mac('appId=' . $v('appId') . '&amount=' . $v('amount') . '&description=' . $v('description') . '&orderId=' . $zid
            . '&message=' . $v('message') . '&resultCode=' . $v('resultCode') . '&transId=' . $v('transId'));
        if (!hash_equals($calc, $mac)) {
            hczs_ck_log('callback sai chữ ký, orderId ' . $zid);
            return rest_ensure_response(array('returnCode' => -1, 'returnMessage' => 'invalid mac'));
        }
        $order = hczs_ck_find($zid);
        hczs_ck_log('callback ' . $v('method') . ' ' . $zid . ' resultCode ' . $v('resultCode') . ($order ? ' → đơn #' . $order->get_order_number() : ''));
        return rest_ensure_response(array('returnCode' => 1, 'returnMessage' => 'Thành công'));
    }
    $calc = hczs_ck_mac('appId=' . $app . '&orderId=' . $zid . '&method=' . $method);
    if (!hash_equals($calc, $mac)) {
        hczs_ck_log('notify sai chữ ký, orderId ' . $zid);
        return rest_ensure_response(array('returnCode' => -1, 'returnMessage' => 'invalid mac'));
    }
    $order = hczs_ck_find($zid);
    if (!$order) {
        $woo = hczs_ck_woo_id_from(hczs_ck_status($zid));
        if ($woo && hczs_ck_attach(wc_get_order($woo), $zid, 'notify')) $order = wc_get_order($woo);
    }
    if ($order) $order->add_order_note('Zalo Checkout SDK: khách chọn ' . ($method === 'BANK' ? 'chuyển khoản' : 'COD') . ' (mã ' . $zid . ').');
    hczs_ck_log('notify ' . $method . ' ' . $zid . ($order ? ' → đơn #' . $order->get_order_number() : ' (chưa thấy đơn)'));
    // Luôn ghi nhận để khách hoàn tất được bước thanh toán; đơn Woo đã tạo trước đó
    return rest_ensure_response(array('returnCode' => 1, 'returnMessage' => 'Thành công'));
}

/* Báo kết quả cho Zalo: 1 thành công, -1 thất bại, 2 đã hoàn tiền */
function hczs_ck_update($order, $code) {
    $zid = (string) $order->get_meta('_hc_ck_order');
    if ($zid === '' || hczs_ck_key() === '') return false;
    $app = hczs_ck_app();
    $path = (string) $order->get_meta('_hc_ck_method') === 'BANK' ? 'bank-callback-payment' : 'cod-callback-payment';
    $mac = hczs_ck_mac('appId=' . $app . '&orderId=' . $zid . '&resultCode=' . $code . '&privateKey=' . hczs_ck_key());
    $r = wp_remote_post(HCZS_CK_API . $app . '/' . $path, array(
        'timeout' => 12,
        'headers' => array('Content-Type' => 'application/json'),
        'body'    => wp_json_encode(array('appId' => $app, 'orderId' => $zid, 'resultCode' => (int) $code, 'mac' => $mac)),
    ));
    $j = is_wp_error($r) ? null : json_decode(wp_remote_retrieve_body($r), true);
    $err = is_array($j) ? (int) (isset($j['err']) ? $j['err'] : (isset($j['error']) ? $j['error'] : -1)) : -1;
    $msg = is_wp_error($r) ? $r->get_error_message() : (is_array($j) && isset($j['msg']) ? $j['msg'] : wp_remote_retrieve_body($r));
    $label = array(1 => 'thành công', -1 => 'thất bại', 2 => 'đã hoàn tiền');
    if ($err === 0) $order->update_meta_data('_hc_ck_sent', (int) $code);
    $order->save();
    $order->add_order_note('Zalo Checkout SDK: báo giao dịch ' . $label[$code] . ($err === 0 ? ' — Zalo đã nhận.' : ' — LỖI ' . $err . ': ' . mb_substr((string) $msg, 0, 200)));
    hczs_ck_log('update ' . $code . ' ' . $zid . ' → ' . $err . ' ' . mb_substr((string) $msg, 0, 120));
    return $err === 0;
}

function hczs_ck_sync($order, $status) {
    $map = array('completed' => 1, 'cancelled' => -1, 'failed' => -1, 'refunded' => 2);
    if (!isset($map[$status]) || (string) $order->get_meta('_hc_ck_order') === '') return;
    $code = $map[$status];
    $sent = $order->get_meta('_hc_ck_sent');
    if ($sent !== '' && (int) $sent === $code) return;
    if ($code === 2 && (int) $sent !== 1) return; // chỉ hoàn tiền khi đã báo thành công
    hczs_ck_update($order, $code);
}

add_action('woocommerce_order_status_changed', function ($id, $from, $to, $order) {
    if ($order && (string) $order->get_meta('_hc_source') === HCZS_SOURCE) hczs_ck_sync($order, $to);
}, 20, 4);

// Thao tác tay trong trang sửa đơn (VD đã nhận chuyển khoản nhưng chưa giao hàng)
add_filter('woocommerce_order_actions', function ($actions, $order = null) {
    if ($order && (string) $order->get_meta('_hc_ck_order') !== '') {
        $actions['hczs_ck_paid'] = 'Zalo Checkout: báo đã thanh toán';
        $actions['hczs_ck_fail'] = 'Zalo Checkout: báo thanh toán thất bại';
    }
    return $actions;
}, 10, 2);
add_action('woocommerce_order_action_hczs_ck_paid', function ($order) { hczs_ck_update($order, 1); });
add_action('woocommerce_order_action_hczs_ck_fail', function ($order) { hczs_ck_update($order, -1); });

add_action('rest_api_init', function () {
    $pub = '__return_true';
    register_rest_route(HCZS_NS, '/za/ck-bind', array('methods' => 'POST', 'callback' => 'hczs_ck_bind', 'permission_callback' => $pub));
    register_rest_route(HCZS_NS, '/za/ck-notify', array('methods' => 'POST', 'callback' => 'hczs_ck_notify', 'permission_callback' => $pub));
});
