import { openPhone, openWebview } from "zmp-sdk";
import { Page, useNavigate, useSnackbar } from "zmp-ui";
import { BRANCHES, COMPANY, HOTLINES, WEBSITE } from "@/config";
import { chatOA, follow } from "@/zalo";
import { copyText } from "@/utils";
import logo from "@/static/logo.webp";
import { IChat, IChevron, ICopy, IPhone, IPin } from "@/components/icons";

const map = (q: string) => openWebview({ url: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q) }).catch(() => {});
const call = (n: string) => openPhone({ phoneNumber: n.replace(/\s/g, "") }).catch(() => {});

export default function ContactPage() {
  const nav = useNavigate();
  const { openSnackbar } = useSnackbar();
  const copy = async (t: string) => {
    const ok = await copyText(t);
    openSnackbar(ok ? { text: "Đã sao chép", type: "success", duration: 1200 } : { text: "Chưa sao chép được", type: "warning" });
  };

  return (
    <Page className="pb-10">
      <div className="ct-hero">
        <button className="ic-btn glass !bg-white/15 !text-white !shadow-none relative z-[1]" onClick={() => nav(-1)} aria-label="Quay lại">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5-7 7 7 7" /></svg>
        </button>
        <div className="relative z-[1] flex flex-col items-center text-center mt-1">
          <img src={logo} alt="" className="w-20 h-20 rounded-[24px] ring-4 ring-white/25 shadow-xl" />
          <p className="text-[22px] font-extrabold tracking-tight mt-3">Home Care</p>
          <p className="text-[13px] font-medium mt-0.5">Chăm sóc mẹ và bé tại nhà · Từ 2008</p>
        </div>
      </div>

      <div className="px-3.5 -mt-12 relative z-[1] space-y-3">
        <div className="ct-actions fade-up">
          <button onClick={() => chatOA()}>
            <span style={{ background: "#0062EF" }}><IChat size={22} /></span>Chat Zalo
          </button>
          <button onClick={() => call(HOTLINES[0].number)}>
            <span style={{ background: "#15803D" }}><IPhone size={22} /></span>Gọi ngay
          </button>
          <button onClick={follow}>
            <span style={{ background: "#C93A2C" }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" /></svg>
            </span>Quan tâm
          </button>
        </div>

        <div className="card fade-up" style={{ animationDelay: "60ms" }}>
          <p className="ct-h">Hotline tư vấn</p>
          {HOTLINES.map((h, i) => (
            <button key={h.number} className="ct-row" onClick={() => call(h.number)}>
              <span className={"ct-ic" + (i === 0 ? " main" : "")}><IPhone size={18} /></span>
              <span className="flex-1 min-w-0 text-left">
                <b className="block text-[16px] text-ink tracking-wide">{h.number}</b>
                <span className="text-[12px] text-muted font-medium">{h.label}</span>
              </span>
              <span className="ct-call">Gọi</span>
            </button>
          ))}
        </div>

        <div className="fade-up" style={{ animationDelay: "120ms" }}>
          <p className="ct-h px-1">Cơ sở Home Care</p>
          <div className="space-y-3">
            {BRANCHES.map((b, i) => (
              <div key={b.name} className="ct-branch">
                <div className="ct-map" aria-hidden="true">
                  <svg viewBox="0 0 320 110" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
                    <path d="M0 70 C60 50 90 95 160 72 S260 40 320 60" stroke="#fff" strokeWidth="10" fill="none" opacity=".75" />
                    <path d="M110 0 L130 110 M230 0 L210 110" stroke="#fff" strokeWidth="7" opacity=".6" />
                    <path d="M0 25 L320 35" stroke="#fff" strokeWidth="5" opacity=".45" />
                  </svg>
                  <span className="ct-pin"><IPin size={22} w={2.2} /></span>
                  <span className="ct-badge">Cơ sở {i + 1}</span>
                </div>
                <div className="p-3.5">
                  <b className="block text-[15px] text-ink tracking-tight">{b.name}</b>
                  <p className="text-[13px] text-muted font-medium mt-0.5 leading-snug">{b.address}</p>
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <button className="btn-ghost !h-10 !text-[13px] !rounded-xl" onClick={() => copy(b.address)}><span className="inline-flex items-center gap-1.5"><ICopy size={15} />Chép địa chỉ</span></button>
                    <button className="btn-main !h-10 !text-[13px] !rounded-xl" onClick={() => map(b.address)}>Chỉ đường</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card fade-up" style={{ animationDelay: "180ms" }}>
          <p className="ct-h">Thông tin công ty</p>
          <p className="text-[13.5px] font-bold text-ink leading-snug">{COMPANY.name}</p>
          <div className="mt-2 space-y-2 text-[13px]">
            <div className="flex gap-2.5"><span className="text-muted font-semibold w-16 shrink-0">Địa chỉ</span><span className="text-ink font-medium">{COMPANY.address}</span></div>
            <button className="flex gap-2.5 text-left w-full" onClick={() => copy(COMPANY.email)}><span className="text-muted font-semibold w-16 shrink-0">Email</span><span className="text-brand-dark font-bold">{COMPANY.email}</span></button>
          </div>
          <button className="ct-web" onClick={() => openWebview({ url: WEBSITE }).catch(() => {})}>
            <span className="flex-1 text-left"><b className="block text-[14px] text-ink">{WEBSITE.replace(/^https?:\/\//, "")}</b><span className="text-[12px] text-muted font-medium">Xem thêm kiến thức chăm sóc mẹ và bé</span></span>
            <IChevron size={18} className="text-ink" />
          </button>
        </div>
      </div>
    </Page>
  );
}
