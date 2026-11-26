import { useState } from "react";
import { saveImageToGallery } from "zmp-sdk";
import { Page, useLocation, useNavigate, useSnackbar } from "zmp-ui";
import { copyText, vnd } from "@/utils";
import { chatOA, follow } from "@/zalo";
import { ICheck, ICopy } from "@/components/icons";
import BankPay from "@/components/bank-pay";

interface Res {
  number: string;
  total: number;
  payment: "cod" | "bacs";
  name?: string;
  phone?: string;
  bank?: { bank: string; code: string; account: string; holder: string; content: string; qr: string };
}

const COLORS = ["#FFD34D", "#FF8A65", "#7DD3FC", "#FFFFFF", "#86EFAC", "#F9A8D4"];

export default function SuccessPage() {
  const nav = useNavigate();
  const { openSnackbar } = useSnackbar();
  const r = (useLocation().state || {}) as Res;
  const [saving, setSaving] = useState(false);
  const bacs = r.payment === "bacs" && !!r.bank;

  const copy = async (t: string, label = "Đã sao chép") => {
    const ok = await copyText(t);
    openSnackbar(ok ? { text: label, type: "success", duration: 1200 } : { text: "Chưa sao chép được, mẹ nhấn giữ để chép nhé", type: "warning" });
  };

  if (!r.number) {
    return (
      <Page className="grid place-items-center px-8 text-center">
        <div>
          <p className="font-extrabold text-ink text-[18px]">Không tìm thấy thông tin đơn</p>
          <p className="text-muted text-[13px] mt-1">Mẹ xem lại đơn trong mục Đơn hàng nhé</p>
          <button className="btn-main mt-5" onClick={() => nav("/orders", { replace: true, animate: false })}>Xem đơn hàng</button>
        </div>
      </Page>
    );
  }

  const saveQR = async () => {
    if (!r.bank) return;
    setSaving(true);
    try {
      await saveImageToGallery({ imageUrl: r.bank.qr });
      openSnackbar({ text: "Đã lưu mã QR vào máy", type: "success" });
    } catch {
      openSnackbar({ text: "Chưa lưu được, mẹ chụp màn hình giúp nhé", type: "warning" });
    }
    setSaving(false);
  };

  return (
    <Page className="pb-10">
      <div className="ok-hero">
        <div className="confetti" aria-hidden="true">
          {Array.from({ length: 22 }).map((_, i) => (
            <i key={i} style={{ left: (i * 4.6 + 2) % 100 + "%", background: COLORS[i % COLORS.length], animationDelay: (i % 7) * 0.12 + "s", transform: `rotate(${i * 37}deg)` }} />
          ))}
        </div>
        <span className="ok-ic"><ICheck size={38} w={2.8} /></span>
        <p className="text-[22px] font-extrabold tracking-tight mt-5">Đặt hàng thành công!</p>
        <p className="text-[13.5px] font-medium mt-1.5 px-4 leading-relaxed">
          Cảm ơn {r.name ? <b>{r.name}</b> : "mẹ"} đã tin chọn Home Care.
          {bacs ? " Mẹ chuyển khoản theo hướng dẫn bên dưới nhé." : " Mẹ chuẩn bị tiền khi nhận hàng nhé."}
        </p>
        <div className="code-pill">
          Mã đơn <b>#{r.number}</b>
          <button onClick={() => copy(String(r.number), "Đã sao chép mã đơn")} aria-label="Sao chép mã đơn"><ICopy size={15} /></button>
        </div>
      </div>

      <div className="px-3.5 -mt-10 relative space-y-3">
        {bacs ? (
          <div className="card fade-up">
            <p className="text-center font-extrabold text-ink text-[17px] tracking-tight">Chuyển khoản để hoàn tất</p>
            <div className="amount-box mt-3">
              <p className="text-[12px] font-semibold text-[#7a4a1d]">Số tiền cần chuyển</p>
              <p className="text-[26px] font-extrabold text-sale tracking-tight leading-tight">{vnd(r.total)}</p>
              <p className="text-[11.5px] font-medium text-[#7a4a1d]">Chưa gồm phí ship, nhân viên sẽ gọi báo</p>
            </div>
            <div className="qr-frame"><img src={r.bank!.qr} alt="Mã QR chuyển khoản" /></div>
            <p className="text-center text-[12.5px] font-semibold text-ink mt-3">Mở app ngân hàng → Quét mã QR</p>
            <BankPay bank={r.bank!} amount={r.total} />
            <button className="btn-ghost mt-2" disabled={saving} onClick={saveQR}>{saving ? "Đang lưu…" : "Lưu mã QR vào máy"}</button>

            <div className="mt-4 rounded-2xl bg-[#faf8f5] px-3.5 py-1">
              <div className="kv"><span>Ngân hàng</span><b>{r.bank!.bank}</b></div>
              <div className="kv"><span>Số tài khoản</span><b className="text-[15px] tracking-wide">{r.bank!.account}</b><button onClick={() => copy(r.bank!.account, "Đã sao chép số tài khoản")}><ICopy size={13} />Chép</button></div>
              <div className="kv"><span>Chủ tài khoản</span><b>{r.bank!.holder}</b></div>
              <div className="kv"><span>Nội dung</span><b>{r.bank!.content}</b><button onClick={() => copy(r.bank!.content, "Đã sao chép nội dung")}><ICopy size={13} />Chép</button></div>
            </div>
            <div className="note-amber mt-3">
              <span className="text-[16px] leading-none">📸</span>
              <span>Chuyển xong, mẹ chụp màn hình giao dịch gửi Home Care qua Zalo để được xác nhận nhanh nhé.</span>
            </div>
          </div>
        ) : (
          <div className="card fade-up">
            <div className="flex items-center gap-3">
              <span className="w-12 h-12 rounded-2xl bg-[#e7f8ee] text-[#15803D] grid place-items-center shrink-0">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7h18v10H3z" /><circle cx="12" cy="12" r="3" /><path d="M6.5 10v4M17.5 10v4" /></svg>
              </span>
              <div className="flex-1">
                <p className="font-extrabold text-ink text-[16px] tracking-tight">Thanh toán khi nhận hàng</p>
                <p className="text-[12.5px] text-muted font-medium">Trả tiền mặt cho người giao hàng</p>
              </div>
            </div>
            <div className="amount-box mt-3">
              <p className="text-[12px] font-semibold text-[#7a4a1d]">Tiền hàng</p>
              <p className="text-[26px] font-extrabold text-sale tracking-tight leading-tight">{vnd(r.total || 0)}</p>
              <p className="text-[11.5px] font-medium text-[#7a4a1d]">+ phí ship (nhân viên gọi báo trước khi giao)</p>
            </div>
          </div>
        )}

        <div className="card fade-up" style={{ animationDelay: "80ms" }}>
          <p className="font-extrabold text-ink text-[16px] tracking-tight mb-4">Tiếp theo sẽ thế nào?</p>
          <div className="tl done"><span className="dot"><ICheck size={16} w={3} /></span><div><b>Home Care đã nhận đơn</b><p>Đơn #{r.number} đã vào hệ thống</p></div></div>
          {bacs && <div className="tl now"><span className="dot">2</span><div><b>Mẹ chuyển khoản</b><p>Quét QR hoặc bấm "Thanh toán bằng app ngân hàng"</p></div></div>}
          <div className={"tl" + (bacs ? "" : " now")}><span className="dot">{bacs ? 3 : 2}</span><div><b>Nhân viên gọi xác nhận</b><p>Báo phí ship{r.phone ? " qua số " + r.phone : ""}, trong giờ làm việc</p></div></div>
          <div className="tl"><span className="dot">{bacs ? 4 : 3}</span><div><b>Giao hàng tận nơi</b><p>{bacs ? "Mẹ nhận hàng" : "Mẹ nhận hàng và thanh toán"}</p></div></div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 fade-up" style={{ animationDelay: "140ms" }}>
          <button className="card !p-3 flex items-center gap-2.5 text-left" onClick={() => chatOA("Mình vừa đặt đơn #" + r.number)}>
            <span className="w-9 h-9 rounded-xl bg-brand-soft text-brand-dark grid place-items-center shrink-0">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v11H9l-5 4z" /></svg>
            </span>
            <span className="text-[13px] font-bold text-ink leading-tight">Chat với<br />Home Care</span>
          </button>
          <button className="card !p-3 flex items-center gap-2.5 text-left" onClick={follow}>
            <span className="w-9 h-9 rounded-xl bg-[#fff1cc] text-[#7a4a00] grid place-items-center shrink-0">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z" /></svg>
            </span>
            <span className="text-[13px] font-bold text-ink leading-tight">Quan tâm<br />để nhận ưu đãi</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button className="btn-ghost" onClick={() => nav("/orders", { replace: true, animate: false })}>Xem đơn hàng</button>
          <button className="btn-main" onClick={() => nav("/", { replace: true, animate: false })}>Tiếp tục mua</button>
        </div>
      </div>
    </Page>
  );
}
