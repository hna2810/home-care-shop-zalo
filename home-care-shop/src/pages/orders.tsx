import { Page, useNavigate } from "zmp-ui";
import { api } from "@/api";
import { useLoad } from "@/hooks";
import { Order } from "@/types";
import { vnd } from "@/utils";
import { chatOA } from "@/zalo";
import { Empty, ErrorBox } from "@/components/ui";
import { IBox } from "@/components/icons";

const COLORS: Record<string, string> = {
  processing: "bg-[#E6F6F9] text-brand-dark",
  "on-hold": "bg-[#FFF7E6] text-[#B45309]",
  pending: "bg-[#FFF7E6] text-[#B45309]",
  completed: "bg-[#ECFDF3] text-[#15803D]",
  cancelled: "bg-[#F3F4F6] text-muted",
  failed: "bg-[#F3F4F6] text-muted",
  refunded: "bg-[#F3F4F6] text-muted",
};

export default function OrdersPage() {
  const nav = useNavigate();
  const { data, error, loading, reload } = useLoad<{ items: Order[] }>("orders", api.myOrders);

  return (
    <Page className="page-tab">
      <div className="topbar">
        <h1 className="flex-1 text-[22px]">Đơn của tôi</h1>
        <button className="text-[13px] text-brand font-semibold" onClick={reload}>Làm mới</button>
      </div>
      {error && !data ? <ErrorBox msg={error} retry={reload} /> : loading && !data ? (
        <div className="px-3.5 pt-1 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-28 rounded-xl sk" />)}</div>
      ) : !data?.items.length ? (
        <Empty img={<span className="w-20 h-20 rounded-full bg-brand-light text-brand grid place-items-center"><IBox size={36} /></span>}
          title="Chưa có đơn hàng nào" sub="Đơn mẹ đặt trong app sẽ hiện ở đây"
          action={<button className="btn-sm solid !px-6 !py-3" onClick={() => nav("/", { replace: true, animate: false })}>Mua sắm ngay</button>} />
      ) : (
        <div className="px-3.5 pt-1 space-y-3">
          {data.items.map((o) => (
            <div key={o.id} className="card">
              <div className="flex items-center text-[12px]">
                <span className="text-muted flex-1">#{o.number} · {o.date}</span>
                <span className={"px-2 py-0.5 rounded-full font-semibold " + (COLORS[o.status] || COLORS.processing)}>{o.status_label}</span>
              </div>
              <div className="mt-2.5 space-y-2">
                {o.items.map((it, i) => (
                  <div key={i} className="flex gap-2.5 items-center">
                    <img src={it.img} alt="" className="w-11 h-11 rounded-md object-cover bg-brand-light" />
                    <p className="flex-1 text-[13px] text-ink line-clamp-1">{it.name}</p>
                    <span className="text-[12px] text-muted">x{it.qty}</span>
                  </div>
                ))}
              </div>
              <div className="flex items-center mt-3 pt-2.5 border-t border-[#F0F2F4]">
                <span className="text-[12px] text-muted flex-1">{o.payment}</span>
                <span className="text-[13px] mr-3">Tổng: <b className="text-sale">{vnd(o.total)}</b></span>
                <button className="btn-sm !bg-white !text-brand border border-brand" onClick={() => chatOA("Mình hỏi về đơn #" + o.number)}>Hỏi đơn</button>
              </div>
            </div>
          ))}
          <p className="text-center text-[12px] text-muted pt-1">Chỉ hiện đơn đặt trong app Home Care Shop</p>
        </div>
      )}
    </Page>
  );
}
