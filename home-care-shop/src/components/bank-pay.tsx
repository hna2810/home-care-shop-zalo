import { useState } from "react";
import { getSystemInfo, openOutApp, saveImageToGallery } from "zmp-sdk";
import { Sheet, useSnackbar } from "zmp-ui";
import { copyText, store } from "@/utils";

// App ngân hàng (mở qua dl.vietqr.io). Lưu ý 26/11/2026: dịch vụ này chỉ MỞ app, không điền sẵn thông tin,
// nên bấm ngân hàng sẽ lưu mã QR vào máy trước để khách chọn "Quét QR → chọn ảnh" trong app.
const APPS: { id: string; name: string }[] = [
  { id: "vcb", name: "Vietcombank" },
  { id: "tcb", name: "Techcombank" },
  { id: "mb", name: "MB Bank" },
  { id: "icb", name: "VietinBank" },
  { id: "bidv", name: "BIDV" },
  { id: "vba", name: "Agribank" },
  { id: "acb", name: "ACB" },
  { id: "vpb", name: "VPBank" },
  { id: "tpb", name: "TPBank" },
  { id: "lpb", name: "LPBank" },
  { id: "hdb", name: "HDBank" },
  { id: "shb", name: "SHB" },
  { id: "vib-2", name: "MyVIB" },
  { id: "seab", name: "SeABank" },
  { id: "ocb", name: "OCB" },
  { id: "cake", name: "Cake" },
];

export interface BankInfo {
  code: string; // mã ngân hàng nhận theo VietQR, VD "lpb"
  account: string;
  content: string;
  qr: string;
}

export default function BankPay({ bank, amount }: { bank: BankInfo; amount: number }) {
  const { openSnackbar } = useSnackbar();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const ios = /ios/i.test(getSystemInfo().platform || "");
  const last = store.get<string>("hc_bank_app", "");
  // Ngân hàng lần trước lên đầu
  const apps = last ? [...APPS.filter((a) => a.id === last), ...APPS.filter((a) => a.id !== last)] : APPS;

  const pay = async (app: { id: string; name: string }) => {
    setBusy(app.id);
    store.set("hc_bank_app", app.id);
    // QR của đơn này đã lưu thì không lưu lại khi khách đổi sang ngân hàng khác
    const savedKey = "hc_qr_saved_" + bank.content;
    if (!store.get<boolean>(savedKey, false)) {
      try {
        await saveImageToGallery({ imageUrl: bank.qr });
        store.set(savedKey, true);
        openSnackbar({ text: "Đã lưu mã QR. Trong app " + app.name + " chọn Quét QR → chọn ảnh", type: "success", duration: 4000 });
      } catch {
        openSnackbar({ text: "Chưa lưu được mã QR, mẹ chụp màn hình mã giúp nhé", type: "warning", duration: 3000 });
      }
    } else {
      openSnackbar({ text: "Mã QR đã có trong máy. Trong app " + app.name + " chọn Quét QR → chọn ảnh", type: "success", duration: 3000 });
    }
    copyText(bank.content);
    const url = "https://dl.vietqr.io/pay?" + new URLSearchParams({
      app: app.id,
      ba: bank.account + "@" + bank.code,
      am: String(Math.round(amount)),
      tn: bank.content,
    }).toString();
    try {
      await openOutApp({ url });
    } catch {
      openSnackbar({ text: "Chưa mở được app " + app.name + ", mẹ mở app và quét mã QR nhé", type: "warning" });
    }
    setBusy("");
    setOpen(false);
  };

  return (
    <>
      <button className="btn-main mt-3" onClick={() => setOpen(true)}>Thanh toán bằng app ngân hàng</button>
      <Sheet visible={open} onClose={() => setOpen(false)} autoHeight mask handler swipeToClose title="Chọn ngân hàng của mẹ">
        <div className="px-4 pb-5">
          <p className="text-[12.5px] text-ink text-center mb-3 font-medium leading-relaxed">
            Bấm ngân hàng của mẹ: mã QR tự lưu vào máy rồi app mở ra. Trong app chọn <b>Quét QR → chọn ảnh</b>, số tiền và nội dung đã có sẵn.
          </p>
          <div className="grid grid-cols-4 gap-x-2 gap-y-3 max-h-[55vh] overflow-y-auto pt-2">
            {apps.map((a) => (
              <button key={a.id} className="flex flex-col items-center gap-1 relative" disabled={!!busy} onClick={() => pay(a)}>
                <img src={`https://cdn.vietqr.io/bank-app-icon/${a.id}-${ios ? "ios" : "android"}.webp`} alt=""
                  className={"w-12 h-12 rounded-xl border bg-white object-cover " + (a.id === last ? "border-brand-dark ring-2 ring-brand-soft" : "border-[#EEF0F2]") + (busy === a.id ? " opacity-40" : "")} />
                {a.id === last && <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-brand-dark text-white text-[9.5px] font-bold rounded px-1.5 whitespace-nowrap">Của mẹ</span>}
                <span className="text-[11px] text-ink leading-tight text-center line-clamp-2">{a.name}</span>
              </button>
            ))}
          </div>
        </div>
      </Sheet>
    </>
  );
}
