# Home Care Shop: Zalo Mini App + WooCommerce

Cửa hàng bán lẻ chạy trong Zalo (Zalo Mini App), lấy sản phẩm và ghi đơn vào WooCommerce qua một plugin WordPress nhỏ.

```
Khách trong Zalo
   │  Mini App (React + zmp-ui + Tailwind)
   ▼
Plugin hc-zalo-shop trên WordPress  →  REST /wp-json/hc/v1/za/*
   │
   ▼
WooCommerce: sản phẩm, giá, Flash Sale, đơn hàng
```

## Thư mục

| Thư mục | Nội dung |
|---|---|
| `home-care-shop/` | Mã nguồn Mini App (ZMP SDK, zmp-ui, Vite) |
| `hc-zalo-shop/` | Plugin WordPress: API sản phẩm, đặt hàng, đơn của tôi, đổi token số điện thoại Zalo, webhook rút lại đồng ý |

## Mini App

Tính năng: trang chủ (banner, Flash Sale, danh mục, gợi ý), danh mục và tìm kiếm, chi tiết sản phẩm có phân loại, giỏ hàng, thanh toán (tự điền tên + SĐT Zalo khi khách đồng ý), COD hoặc chuyển khoản VietQR, mở app ngân hàng, đơn của tôi, liên hệ.

```bash
cd home-care-shop
npm install
cp src/config.example.ts src/config.local.ts   # điền API, OA ID, liên hệ
npx vite . --port 5174                           # xem thử trên máy
npm run build                                    # build ra www/
npx zmp login                                    # đăng nhập bằng QR Zalo
npx zmp deploy -t -p -m "ghi chú"                # đẩy bản thử nghiệm
```

`src/config.local.ts` và `.env` (token zmp) không được đưa lên Git.

## Plugin `hc-zalo-shop`

Chép thư mục vào `wp-content/plugins/` rồi kích hoạt. Cấu hình ở **WooCommerce → Zalo Mini App**:

- Zalo App Secret key: đổi token thành số điện thoại khách
- Zalo App API Key (Open APIs): kiểm tra chữ ký webhook
- Zalo Mini App ID: webhook chỉ xử lý sự kiện của đúng app này
- Email nhận báo đơn, banner trang chủ app, thông tin chuyển khoản dự phòng

| Route | Mô tả |
|---|---|
| `GET za/home` | banner, Flash Sale, bán chạy, danh mục |
| `GET za/categories` | danh mục |
| `GET za/products` | danh sách (`cat`, `q`, `sort`, `sale`, `page`) |
| `GET za/product/{id}` | chi tiết, biến thể, sản phẩm liên quan |
| `POST za/order` | tạo đơn WooCommerce (giá tính lại ở server) |
| `GET za/my-orders` | đơn của khách theo Zalo user ID (header `X-Zalo-Token`) |
| `POST za/phone` | đổi token `getPhoneNumber` thành số điện thoại |
| `POST za/webhook` | sự kiện `user.revoke.consent` (chữ ký `X-ZEvent-Signature`) |

Route công khai được LiteSpeed cache 10 phút và trả `Access-Control-Allow-Origin: *`; route có dữ liệu khách không bao giờ cache.

Lưu ý: trên WooCommerce lưu đơn kiểu cũ (không HPOS), `wc_get_orders()` bỏ qua `meta_query` và trả về tất cả đơn, nên plugin tra đơn theo Zalo ID bằng SQL trực tiếp.
