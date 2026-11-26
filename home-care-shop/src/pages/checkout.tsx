import { useEffect, useState } from "react";
import { useAtom } from "jotai";
import { Page, useLocation, useNavigate, useSnackbar } from "zmp-ui";
import { api } from "@/api";
import { clearCache } from "@/hooks";
import { cartAtom } from "@/state";
import { isPhoneVN, store, vnd } from "@/utils";
import { getContact } from "@/zalo";
import { TopBar } from "@/components/ui";
import { ICheck } from "@/components/icons";

interface Form {
  name: string;
  phone: string;
  address: string;
  note: string;
  payment: "cod" | "bacs";
}

const Ico = ({ d, s = 18 }: { d: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
const I = {
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.8-3.6 3.9-6 7.5-6s6.7 2.4 7.5 6",
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2",
  pin: "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  note: "M5 4h14v16H5zM9 9h6M9 13h6M9 17h3",
  cash: "M3 7h18v10H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6.5 10v4M17.5 10v4",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z",
  box: "M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5zM3.5 7.5 12 12l8.5-4.5M12 12v9",
  lock: "M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
};

export default function CheckoutPage() {
  const nav = useNavigate();
  const { state } = useLocation() as { state?: { only?: string } };
  const { openSnackbar } = useSnackbar();
  const [cart, setCart] = useAtom(cartAtom);
  const items = state?.only ? cart.filter((i) => i.key === state.only) : cart;
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  const regular = items.reduce((s, i) => s + Math.max(i.regular, i.price) * i.qty, 0);
  const qty = items.reduce((s, i) => s + i.qty, 0);

  const saved = store.get<Partial<Form>>("hc_contact", {});
  const [f, setF] = useState<Form>({ name: saved.name || "", phone: saved.phone || "", address: saved.address || "", note: "", payment: "cod" });
  const [filling, setFilling] = useState(false);
  const [filled, setFilled] = useState(false);
  const [sending, setSending] = useState(false);
  const [touched, setTouched] = useState(false);
  const [showItems, setShowItems] = useState(items.length <= 2);
  const set = (k: keyof Form, v: string) => setF((o) => ({ ...o, [k]: v }));

  // Tự điền tên + SĐT từ Zalo (hỏi quyền 1 lần), địa chỉ lấy từ đơn trước
  const autofill = async (ask: boolean) => {
    setFilling(true);
    const timeout = <T,>(pr: Promise<T>, v: T) => Promise.race([pr, new Promise<T>((res) => setTimeout(() => res(v), 20000))]);
    const [c, prof] = await Promise.all([
      timeout(getContact(ask), { name: "", phone: "" }),
      timeout(api.profile().catch(() => null), null),
    ]);
    let got = false;
    setF((o) => {
      const n = { ...o, name: o.name || c.name || prof?.name || "", phone: o.phone || c.phone || prof?.phone || "", address: o.address || prof?.address || "" };
      got = !!(n.name && n.phone);
      return n;
    });
    setFilled(got || !!(c.name || c.phone));
    setFilling(false);
  };

  useEffect(() => {
    if (!items.length) nav("/cart", { replace: true });
    else if (!f.name || !f.phone) autofill(true);
  }, []);

  const nameOk = f.name.trim().length >= 2;
  const phoneOk = isPhoneVN(f.phone);

  const submit = async () => {
    setTouched(true);
    if (!nameOk || !phoneOk) return openSnackbar({ text: "Mẹ nhập giúp họ tên và số điện thoại nhé", type: "warning" });
    setSending(true);
    try {
      const r = await api.order({
        items: items.map((i) => ({ id: i.id, variation_id: i.variation_id, qty: i.qty })),
        name: f.name.trim(),
        phone: f.phone.replace(/\s|\./g, ""),
        address: f.address.trim(),
        note: f.note.trim(),
        payment: f.payment,
      });
      store.set("hc_contact", { name: f.name.trim(), phone: f.phone.trim(), address: f.address.trim() });
      const keys = items.map((i) => i.key);
      setCart(cart.filter((i) => !keys.includes(i.key)));
      clearCache("orders");
      nav("/success", { replace: true, state: { ...r, name: f.name.trim(), phone: f.phone.trim() } });
    } catch (e: any) {
      openSnackbar({ text: e.message || "Chưa đặt được hàng, mẹ thử lại giúp nhé", type: "error" });
    } finally {
      setSending(false);
    }
  };

  return (
    <Page className="pb-32">
      <TopBar title="Thanh toán" />
      <div className="steps">
        <span className="done"><i><ICheck size={12} w={3} /></i>Giỏ hàng</span><hr className="done" />
        <span className="cur"><i>2</i>Thông tin</span><hr />
        <span><i>3</i>Hoàn tất</span>
      </div>

      <div className="px-3.5 space-y-3">
        <div className="card fade-up">
          <div className="sec-title"><span><Ico d={I.user} /></span><b>Người nhận</b></div>
          {f.name && f.phone ? (
            filled && <div className="zalo-ok"><ICheck size={16} w={2.6} />Đã điền sẵn từ Zalo, mẹ kiểm tra lại giúp nhé</div>
          ) : (
            <button className="zalo-fill" disabled={filling} onClick={() => autofill(true)}>
              <span className="zl">Zalo</span>
              <span className="flex-1 min-w-0">
                <b className="block text-[14px]">{filling ? "Đang lấy thông tin…" : "Điền nhanh bằng Zalo"}</b>
                <span className="text-[12px] font-medium">Tên và số điện thoại, không cần gõ</span>
              </span>
              {!filling && <span className="go">Dùng</span>}
            </button>
          )}
          <label className={"ifield" + (touched && !nameOk ? " bad" : "")}>
            <span>Họ tên <i>*</i></span>
            <Ico d={I.user} />
            <input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Tên người nhận" autoComplete="name" />
            {touched && !nameOk && <em>Mẹ nhập họ tên giúp nhé</em>}
          </label>
          <label className={"ifield" + (touched && !phoneOk ? " bad" : "")}>
            <span>Số điện thoại <i>*</i></span>
            <Ico d={I.phone} />
            <input value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="09xx xxx xxx" inputMode="tel" autoComplete="tel" />
            {touched && !phoneOk && <em>Số điện thoại chưa đúng</em>}
          </label>
          <label className="ifield">
            <span>Địa chỉ nhận hàng <small>(không bắt buộc)</small></span>
            <Ico d={I.pin} />
            <textarea rows={2} value={f.address} onChange={(e) => set("address", e.target.value)} placeholder="Số nhà, đường, phường/xã, tỉnh/thành" />
          </label>
          <label className="ifield">
            <span>Ghi chú <small>(không bắt buộc)</small></span>
            <Ico d={I.note} />
            <input value={f.note} onChange={(e) => set("note", e.target.value)} placeholder="VD: gọi trước khi giao" />
          </label>
        </div>

        <div className="card fade-up" style={{ animationDelay: "60ms" }}>
          <div className="sec-title"><span><Ico d={I.cash} /></span><b>Hình thức thanh toán</b></div>
          <button className={"paycard" + (f.payment === "cod" ? " on" : "")} onClick={() => set("payment", "cod")}>
            <span className="pi"><Ico d={I.cash} s={22} /></span>
            <span className="flex-1"><span className="pt block">Thanh toán khi nhận hàng</span><span className="ps block">Trả tiền mặt cho người giao (COD)</span></span>
            <span className="radio" />
          </button>
          <button className={"paycard" + (f.payment === "bacs" ? " on" : "")} onClick={() => set("payment", "bacs")}>
            <span className="pi"><Ico d={I.qr} s={22} /></span>
            <span className="flex-1"><span className="pt block">Chuyển khoản<span className="tagline">QR</span></span><span className="ps block">Quét mã QR hoặc mở app ngân hàng</span></span>
            <span className="radio" />
          </button>
        </div>

        <div className="card fade-up" style={{ animationDelay: "120ms" }}>
          <button className="sec-title w-full !mb-0" onClick={() => setShowItems(!showItems)}>
            <span><Ico d={I.box} /></span><b className="flex-1 text-left">Sản phẩm ({qty})</b>
            <span className="!w-auto !h-auto !bg-transparent text-[13px] font-bold text-brand-dark">{showItems ? "Thu gọn" : "Xem"}</span>
          </button>
          {!showItems && (
            <div className="flex -space-x-2 mt-3">
              {items.slice(0, 6).map((i) => <img key={i.key} src={i.img} alt="" className="w-11 h-11 rounded-xl object-cover ring-2 ring-white bg-[#f6f3ee]" />)}
              {items.length > 6 && <span className="w-11 h-11 rounded-xl ring-2 ring-white bg-[#ece6dd] grid place-items-center text-[12px] font-bold">+{items.length - 6}</span>}
            </div>
          )}
          {showItems && (
            <div className="space-y-3 mt-3">
              {items.map((i) => (
                <div key={i.key} className="flex gap-3 items-center">
                  <span className="relative shrink-0">
                    <img src={i.img} alt="" className="w-14 h-14 rounded-xl object-cover bg-[#f6f3ee]" />
                    <b className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-ink text-white text-[11px] grid place-items-center">{i.qty}</b>
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] text-ink font-semibold line-clamp-2 leading-snug">{i.name}</p>
                    {i.variant && <p className="text-[12px] text-muted font-medium">{i.variant}</p>}
                  </div>
                  <b className="text-[13.5px] text-ink">{vnd(i.price * i.qty)}</b>
                </div>
              ))}
            </div>
          )}
          <div className="border-t border-dashed border-[#d9d1c6] mt-4 pt-3 space-y-1.5 text-[13.5px]">
            <div className="flex justify-between"><span className="text-muted font-medium">Giá gốc</span><span className="text-ink">{vnd(regular)}</span></div>
            {regular > total && <div className="flex justify-between"><span className="text-muted font-medium">Giảm giá</span><span className="text-[#15803D] font-bold">-{vnd(regular - total)}</span></div>}
            <div className="flex justify-between"><span className="text-muted font-medium">Phí ship</span><span className="text-ink font-semibold">Nhân viên gọi báo</span></div>
            <div className="flex justify-between items-baseline pt-1"><b className="text-ink">Tiền hàng</b><b className="text-sale text-[18px]">{vnd(total)}</b></div>
          </div>
        </div>

        <p className="safe-note"><Ico d={I.lock} s={14} />Thông tin của mẹ chỉ dùng để giao hàng</p>
      </div>

      <div className="checkout-bar">
        <div className="flex-1">
          <p className="text-[12px] text-muted font-semibold">Tiền hàng ({qty})</p>
          <p className="text-[19px] font-extrabold text-sale leading-tight tracking-tight">{vnd(total)}</p>
        </div>
        <button className="btn-main btn-coral !w-auto !px-7" disabled={sending} onClick={submit}>{sending ? "Đang gửi…" : "Đặt hàng"}</button>
      </div>
    </Page>
  );
}
