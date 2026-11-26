import { ReactNode, useEffect, useState } from "react";
import { useNavigate } from "zmp-ui";
import { Product } from "@/types";
import { decode, flashLeft, mmss, vnd } from "@/utils";
import { useAtom } from "jotai";
import { cartAtom } from "@/state";
import { IBolt, ICheck, IPlus, IStar } from "@/components/icons";

export function Price({ price, regular, max, big }: { price: number; regular?: number; max?: number; big?: boolean }) {
  const range = !!max && max > price;
  return (
    <div className={"flex items-baseline flex-wrap " + (big ? "gap-2" : "gap-x-1.5")}>
      <span className={(big ? "text-[24px]" : "text-[15.5px]") + " font-extrabold text-sale leading-tight tracking-tight"}>
        {vnd(price)}{range ? " – " + vnd(max!) : ""}
      </span>
      {!range && regular && regular > price ? (
        <span className={(big ? "text-sm" : "text-xs") + " text-muted line-through"}>{vnd(regular)}</span>
      ) : null}
    </div>
  );
}

export function ProductCard({ p, flash, i = 0 }: { p: Product; flash?: boolean; i?: number }) {
  const nav = useNavigate();
  const [cart, setCart] = useAtom(cartAtom);
  const [done, setDone] = useState(false);

  // Sản phẩm đơn: bấm + là vào giỏ luôn; có phân loại thì mở trang chọn
  const quick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (p.type === "variable" || !p.in_stock) return nav("/product/" + p.id);
    const key = p.id + "-0";
    const ex = cart.find((c) => c.key === key);
    setCart(ex ? cart.map((c) => (c.key === key ? { ...c, qty: c.qty + 1 } : c))
      : [...cart, { key, id: p.id, variation_id: 0, name: decode(p.name), variant: "", img: p.img, price: p.price, regular: p.regular, qty: 1 }]);
    setDone(true);
    setTimeout(() => setDone(false), 900);
  };

  return (
    <div role="button" className="pcard fade-up" style={{ animationDelay: Math.min(i, 8) * 45 + "ms" }} onClick={() => nav("/product/" + p.id)}>
      <div className="pcard-img">
        <img src={p.img} alt="" loading="lazy" decoding="async" />
        {p.off > 0 && <span className="pcard-off">-{p.off}%</span>}
        {flash && p.off > 0 && <span className="pcard-flash"><IBolt size={10} />FLASH</span>}
        {!p.in_stock && <span className="absolute inset-0 bg-white/60 grid place-items-center text-[12px] font-bold text-muted">Tạm hết hàng</span>}
      </div>
      <div className="px-3 pt-2.5 pb-3 flex flex-col gap-1.5 flex-1">
        <p className="text-[13px] leading-[1.4] text-ink font-medium line-clamp-2 min-h-[36px]">{decode(p.name)}</p>
        <div className="flex items-center gap-1 text-[11px] text-muted">
          {p.rating > 0 && (<><IStar size={12} className="text-[#E89B00]" /><b className="text-ink font-semibold">{p.rating.toFixed(1)}</b><span className="mx-0.5 opacity-50">|</span></>)}
          {p.sold ? <span>Đã bán {p.sold}</span> : null}
        </div>
        <div className="pr-9 mt-auto">
          <Price price={p.price} regular={p.regular} />
        </div>
      </div>
      <button className={"pcard-add" + (done ? " done" : "")} onClick={quick} aria-label="Thêm vào giỏ">
        {done ? <ICheck size={17} w={2.6} /> : <IPlus size={18} w={2.4} />}
      </button>
    </div>
  );
}

export function ProductGrid({ items, flash }: { items: Product[]; flash?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {items.map((p, i) => <ProductCard key={p.id} p={p} flash={flash} i={i} />)}
    </div>
  );
}

export function GridSkeleton({ n = 4 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="pcard">
          <div className="pcard-img sk" />
          <div className="p-2.5 space-y-2"><div className="h-3 sk rounded" /><div className="h-3 w-2/3 sk rounded" /></div>
        </div>
      ))}
    </div>
  );
}

export function useFlash() {
  const [s, setS] = useState(flashLeft());
  useEffect(() => {
    const t = setInterval(() => setS(flashLeft()), 1000);
    return () => clearInterval(t);
  }, []);
  return s;
}

export function Countdown() {
  const [m, s] = mmss(useFlash()).split(":");
  return (
    <span className="inline-flex items-center gap-[3px] text-white font-bold text-xs">
      <b className="cd">00</b>:<b className="cd">{m}</b>:<b className="cd">{s}</b>
    </span>
  );
}

export function TopBar({ title, back = true, right }: { title: string; back?: boolean; right?: ReactNode }) {
  const nav = useNavigate();
  return (
    <div className="topbar">
      {back ? (
        <button className="ic-btn mr-1" onClick={() => nav(-1)} aria-label="Quay lại">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5-7 7 7 7" /></svg>
        </button>
      ) : <span className="w-1" />}
      <h1 className="flex-1 text-[18px] truncate">{title}</h1>
      {right}
    </div>
  );
}

export function Empty({ img, title, sub, action }: { img?: ReactNode; title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center px-8 py-14 gap-2">
      {img}
      <p className="font-bold text-ink text-[15px] mt-2">{title}</p>
      {sub && <p className="text-muted text-[13px]">{sub}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorBox({ msg, retry }: { msg: string; retry: () => void }) {
  return (
    <Empty title="Chưa tải được dữ liệu" sub={msg}
      action={<button className="btn-outline" onClick={retry}>Thử lại</button>} />
  );
}
