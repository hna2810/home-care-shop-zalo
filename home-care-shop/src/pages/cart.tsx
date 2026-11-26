import { useAtom, useAtomValue } from "jotai";
import { Page, useNavigate, useSnackbar } from "zmp-ui";
import { api } from "@/api";
import { useLoad } from "@/hooks";
import { cartAtom, cartCountAtom, cartTotalAtom } from "@/state";
import { Product } from "@/types";
import { decode, vnd } from "@/utils";
import { GridSkeleton, Price, ProductGrid } from "@/components/ui";
import { IMinus, IPlus, ITrash } from "@/components/icons";

// Minh họa giỏ trống: túi mua sắm có trái tim
const EmptyArt = () => (
  <svg className="empty-art" width="150" height="130" viewBox="0 0 150 130" fill="none">
    <ellipse cx="75" cy="120" rx="46" ry="6" fill="#0B5F6D" opacity=".08" />
    <circle cx="28" cy="34" r="6" fill="#FFD34D" />
    <circle cx="126" cy="26" r="4" fill="#FF9A62" />
    <circle cx="120" cy="78" r="3" fill="#0E7A8C" opacity=".5" />
    <path d="M38 46h74l-6 62a8 8 0 0 1-8 7H52a8 8 0 0 1-8-7z" fill="#E3F5F7" stroke="#0E7A8C" strokeWidth="3" strokeLinejoin="round" />
    <path d="M56 54V40a19 19 0 0 1 38 0v14" stroke="#0E7A8C" strokeWidth="3" strokeLinecap="round" />
    <path d="M75 98s-15-8.7-15-18.4c0-4.6 3.6-8 8-8 3 0 5.6 1.7 7 4 1.4-2.3 4-4 7-4 4.4 0 8 3.4 8 8C90 89.3 75 98 75 98z" fill="#C42A3F" />
  </svg>
);

function Addons({ exclude }: { exclude: number[] }) {
  const nav = useNavigate();
  const { openSnackbar } = useSnackbar();
  const [cart, setCart] = useAtom(cartAtom);
  const { data } = useLoad<any>("picks-best", () => api.products({ sort: "best", page: 1 }));
  const items: Product[] = (data?.items || []).filter((p: Product) => !exclude.includes(p.id)).slice(0, 8);
  if (!items.length) return null;

  const add = (p: Product) => {
    if (p.type === "variable") return nav("/product/" + p.id);
    const key = p.id + "-0";
    setCart([...cart, { key, id: p.id, variation_id: 0, name: decode(p.name), variant: "", img: p.img, price: p.price, regular: p.regular, qty: 1 }]);
    openSnackbar({ text: "Đã thêm vào giỏ", type: "success", duration: 1200 });
  };

  return (
    <div className="mt-5">
      <div className="sec-h"><h2>Mua kèm cho tiện<small>Các mẹ hay mua cùng</small></h2></div>
      <div className="flex gap-2.5 overflow-x-auto no-sb -mx-3.5 px-3.5 pb-1">
        {items.map((p) => (
          <div key={p.id} className="addon" role="button" onClick={() => nav("/product/" + p.id)}>
            <div className="relative">
              <img src={p.img} alt="" loading="lazy" decoding="async" />
              {p.off > 0 && <span className="pcard-off !top-1.5 !left-1.5">-{p.off}%</span>}
            </div>
            <p className="text-[12px] leading-snug text-ink font-medium line-clamp-2 mt-2 min-h-[32px]">{decode(p.name)}</p>
            <div className="flex items-end justify-between mt-1">
              <Price price={p.price} />
              <button className="pcard-add !static !w-7 !h-7 !rounded-[9px]" onClick={(e) => { e.stopPropagation(); add(p); }} aria-label="Thêm"><IPlus size={15} w={2.6} /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CartPage() {
  const nav = useNavigate();
  const [cart, setCart] = useAtom(cartAtom);
  const total = useAtomValue(cartTotalAtom);
  const count = useAtomValue(cartCountAtom);
  const regularTotal = cart.reduce((s, i) => s + Math.max(i.regular, i.price) * i.qty, 0);
  const saved = regularTotal - total;
  const best = useLoad<any>("picks-best", () => api.products({ sort: "best", page: 1 }));

  const setQty = (key: string, q: number) =>
    setCart(q <= 0 ? cart.filter((i) => i.key !== key) : cart.map((i) => (i.key === key ? { ...i, qty: Math.min(99, q) } : i)));

  return (
    <Page className="page-tab">
      <div className="topbar">
        <h1 className="flex-1 text-[24px]">Giỏ hàng</h1>
        {cart.length > 0 && <span className="text-[13px] font-semibold text-brand-dark bg-brand-soft rounded-full px-3 py-1">{count} sản phẩm</span>}
      </div>

      {cart.length === 0 ? (
        <div className="px-3.5">
          <div className="card flex flex-col items-center text-center pt-8 pb-6">
            <EmptyArt />
            <p className="font-extrabold text-ink text-[18px] tracking-tight mt-3">Giỏ hàng còn trống</p>
            <p className="text-muted text-[13px] mt-1 px-6">Mẹ chọn vài món chăm sóc cho mình và bé nhé, có nhiều món đang giảm giá</p>
            <button className="btn-main btn-coral !w-auto !px-8 mt-5" onClick={() => nav("/category?sale=1", { animate: false })}>Săn sale ngay</button>
          </div>
          <div className="mt-5">
            <div className="sec-h"><h2>Bán chạy nhất</h2></div>
            {best.loading && !best.data ? <GridSkeleton n={4} /> : <ProductGrid items={(best.data?.items || []).slice(0, 6)} />}
          </div>
        </div>
      ) : (
        <div className="px-3.5 pt-1 pb-52">
          {saved > 0 && (
            <div className="save-card mb-3 fade-up">
              <span className="w-9 h-9 rounded-xl bg-white/20 grid place-items-center text-[17px] font-black">%</span>
              <span className="flex-1">Mẹ đang tiết kiệm <b className="text-[15px]">{vnd(saved)}</b> so với giá gốc</span>
            </div>
          )}

          <div className="space-y-3">
            {cart.map((i, idx) => (
              <div key={i.key} className="ci" style={{ animationDelay: idx * 50 + "ms" }}>
                <img src={i.img} alt="" className="ci-img" onClick={() => nav("/product/" + i.id)} />
                <div className="flex-1 min-w-0 flex flex-col py-0.5">
                  <div className="flex gap-2">
                    <p className="flex-1 text-[13.5px] text-ink font-semibold line-clamp-2 leading-snug">{i.name}</p>
                    <button className="text-muted -mt-0.5 p-1" onClick={() => setQty(i.key, 0)} aria-label="Xóa"><ITrash size={16} /></button>
                  </div>
                  {i.variant && <span className="ci-var">{i.variant}</span>}
                  <div className="mt-auto pt-2 flex items-end justify-between">
                    <div>
                      <b className="text-sale text-[15.5px] font-extrabold">{vnd(i.price)}</b>
                      {i.regular > i.price && <p className="text-[11px] text-muted line-through leading-none mt-0.5">{vnd(i.regular)}</p>}
                    </div>
                    <div className="qty qty-sm">
                      <button onClick={() => setQty(i.key, i.qty - 1)} aria-label="Bớt"><IMinus size={14} /></button>
                      <span>{i.qty}</span>
                      <button onClick={() => setQty(i.key, i.qty + 1)} aria-label="Thêm"><IPlus size={14} /></button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Addons exclude={cart.map((i) => i.id)} />

          <div className="card mt-5">
            <p className="font-extrabold text-ink text-[16px] tracking-tight mb-2">Tóm tắt đơn</p>
            <div className="sum-row"><span className="text-muted">Giá gốc</span><span>{vnd(regularTotal)}</span></div>
            {saved > 0 && <div className="sum-row"><span className="text-muted">Giảm giá</span><span className="text-[#15803D] font-bold">-{vnd(saved)}</span></div>}
            <div className="sum-row"><span className="text-muted">Phí ship</span><span>Nhân viên gọi báo</span></div>
            <div className="sum-row border-t border-dashed border-[#e0d9cf] mt-2 pt-3"><b>Tạm tính</b><b className="text-sale text-[17px]">{vnd(total)}</b></div>
          </div>
        </div>
      )}

      {cart.length > 0 && (
        <div className="checkout-bar cart-bar-up">
          <div className="flex-1">
            <p className="text-[12px] text-muted font-medium">Tạm tính ({count})</p>
            <p className="text-[19px] font-extrabold text-sale leading-tight tracking-tight">{vnd(total)}</p>
          </div>
          <button className="btn-main btn-coral !w-auto !px-7" onClick={() => nav("/checkout")}>Đặt hàng</button>
        </div>
      )}
    </Page>
  );
}
