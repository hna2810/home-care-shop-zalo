<?php
/**
 * Webhook Zalo Mini App: sự kiện khách rút lại sự đồng ý và xóa dữ liệu (user.revoke.consent).
 * Zalo gửi POST JSON {event, appId, userId, timestamp} kèm header X-ZEvent-Signature
 * = sha256(các giá trị xếp theo tên trường A-Z nối lại + API Key của Zalo App).
 */
if (!defined('ABSPATH')) exit;


add_action('rest_api_init', function () {
    register_rest_route(HCZS_NS, '/za/webhook', array(
        'methods' => 'POST',
        'callback' => 'hczs_webhook',
        'permission_callback' => '__return_true',
    ));
});

function hczs_zevent_signature($data, $api_key) {
    $keys = array_keys($data);
    sort($keys, SORT_STRING);
    $content = '';
    foreach ($keys as $k) {
        $v = $data[$k];
        if (is_array($v) || is_object($v)) $v = wp_json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        elseif (is_bool($v)) $v = $v ? 'true' : 'false';
        elseif ($v === null) $v = 'null';
        $content .= (string) $v;
    }
    return hash('sha256', $content . $api_key);
}

// Ghi 20 sự kiện gần nhất để kiểm tra trong trang cài đặt
function hczs_webhook_log($row) {
    $log = get_option('hczs_webhook_log', array());
    array_unshift($log, $row);
    update_option('hczs_webhook_log', array_slice($log, 0, 20), false);
}

function hczs_webhook(WP_REST_Request $req) {
    $raw = $req->get_body();
    $data = json_decode($raw, true);
    if (!is_array($data)) return new WP_REST_Response(array('error' => 1, 'message' => 'bad json'), 400);

    $api_key = hczs_opt('apikey');
    $sig = strtolower(trim((string) $req->get_header('x_zevent_signature')));
    $valid = $api_key !== '' && $sig !== '' && hash_equals(hczs_zevent_signature($data, $api_key), $sig);
    $event = isset($data['event']) ? sanitize_text_field($data['event']) : '';

    hczs_webhook_log(array(
        'time' => current_time('mysql'), 'event' => $event,
        'app' => isset($data['appId']) ? sanitize_text_field((string) $data['appId']) : '',
        'user' => isset($data['userId']) ? substr(preg_replace('/\D/', '', (string) $data['userId']), 0, 6) . '…' : '',
        'sig' => $api_key === '' ? 'chưa có API key' : ($valid ? 'hợp lệ' : 'SAI'),
    ));

    // Có API key thì bắt buộc đúng chữ ký; chưa có key thì vẫn trả 200 để Zalo kiểm tra URL được, nhưng không xử lý dữ liệu
    if ($api_key !== '' && !$valid) return new WP_REST_Response(array('error' => 1, 'message' => 'invalid signature'), 401);
    if ($api_key === '') return new WP_REST_Response(array('error' => 0, 'message' => 'received'), 200);

    if ($event === 'user.revoke.consent' && !empty($data['userId'])
        && hczs_opt('miniapp') !== '' && (string) ($data['appId'] ?? '') === hczs_opt('miniapp')) {
        $n = hczs_revoke_user(preg_replace('/\D/', '', (string) $data['userId']));
        return new WP_REST_Response(array('error' => 0, 'message' => 'ok', 'orders' => $n), 200);
    }
    return new WP_REST_Response(array('error' => 0, 'message' => 'ignored'), 200);
}

/**
 * Rút lại đồng ý: bỏ liên kết Zalo của khách khỏi các đơn, xóa tên/SĐT/địa chỉ trên đơn đã kết thúc.
 * Đơn đang xử lý giữ thông tin để giao nốt, đánh dấu và tự xóa khi đơn hoàn tất/hủy.
 */
function hczs_revoke_user($uid) {
    if ($uid === '') return 0;
    $orders = hczs_orders_of($uid, 500);
    // Chốt an toàn: một khách không thể có quá nhiều đơn; nếu có là truy vấn sai, dừng lại
    if (count($orders) > 50) {
        hczs_webhook_log(array('time' => current_time('mysql'), 'event' => 'ABORT', 'app' => '', 'user' => '', 'sig' => 'quá nhiều đơn: ' . count($orders)));
        return 0;
    }
    foreach ($orders as $o) {
        $o->delete_meta_data('_hc_zalo_uid');
        if (in_array($o->get_status(), array('completed', 'cancelled', 'refunded', 'failed'), true)) {
            hczs_anonymize_order($o);
        } else {
            $o->update_meta_data('_hc_revoke_pending', 1);
            $o->add_order_note('Khách đã rút lại đồng ý chia sẻ dữ liệu trên Zalo Mini App. Tên, SĐT, địa chỉ sẽ tự xóa khi đơn hoàn tất hoặc hủy.');
        }
        $o->save();
    }
    return count($orders);
}

function hczs_anonymize_order($o) {
    $o->set_billing_first_name('Đã xóa');
    $o->set_billing_last_name('');
    $o->set_billing_phone('');
    $o->set_billing_address_1('');
    $o->set_billing_email('');
    $o->set_shipping_first_name('Đã xóa');
    $o->set_shipping_last_name('');
    $o->set_shipping_phone('');
    $o->set_shipping_address_1('');
    $o->set_customer_note('');
    $o->set_customer_ip_address('');
    $o->delete_meta_data('_hc_revoke_pending');
    $o->update_meta_data('_hc_data_removed', current_time('mysql'));
    $o->add_order_note('Đã xóa thông tin cá nhân của khách theo yêu cầu rút lại đồng ý trên Zalo Mini App.');
}

// Đơn được đánh dấu chờ xóa: xóa khi chuyển sang trạng thái kết thúc
add_action('woocommerce_order_status_changed', function ($order_id, $from, $to, $order) {
    if (!in_array($to, array('completed', 'cancelled', 'refunded', 'failed'), true)) return;
    if (!$order || !$order->get_meta('_hc_revoke_pending')) return;
    hczs_anonymize_order($order);
    $order->save();
}, 20, 4);
