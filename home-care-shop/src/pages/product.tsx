import { useEffect, useMemo, useState } from "react";
import { useAtom } from "jotai";
import { Page, Sheet, Swiper, useNavigate, useParams, useSnackbar } from "zmp-ui";
import { api } from "@/api";
import { useLoad } from "@/hooks";
import { cartAtom } from "@/state";
import { ProductDetail, Variation } from "@/types";
import { decode, mmss, vnd } from "@/utils";
import { chatOA } from "@/zalo";
import { ErrorBox, Price, ProductGrid, TopBar, useFlash } from "@/components/ui";
import { IBolt, ICart, IChat, IMinus, IPlus, IStar } from "@/components/icons";

export default function ProductPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { openSnackbar } = useSnackbar();
  const { data: p, error, loading, reload } = useLoad<ProductDetail>("p" + id, () => api.product(Number(id)));
  const [cart, setCart] = useAtom(cartAtom);
  const [pick, setPick] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);
  const [sheet, setSheet] = useState<"" | "cart" | "buy">("");
  const [more, setMore] = useState(false);
  const left = useFlash();
  const [solid, setSolid] = useState(false);
  const [slide, setSlide] = useState(0);

  useEffect(() => {
    // Biến thể chỉ có 1 lựa chọn thì chọn sẵn
    if (!p) return;
    const pre: Record<string, string> = {};
    p.attributes.forEach((a) => a.options.length === 1 && (pre[a.name] = a.options[0]));
    setPick(pre);
    setQty(1);
  }, [p?.id]);

  const variation: Variation | undefined = useMemo(() => {
    if (!p || p.type !== "variable") return undefined;
    return p.variations.find((v) => p.attributes.every((a) => !v.attrs[a.name] || v.attrs[a.name] === pick[a.name]));
  }, [p, pick]);

  const complete = !!p && (p.type !== "variable" || p.attributes.every((a) => pick[a.name]));
  const price = variation ? variation.price : p?.price || 0;
  const regular = variation ? variation.regular : p?.regular || 0;
  const inStock = variation ? variation.in_stock : !!p?.in_stock;

  const add = (mode: "cart" | "buy") => {
    if (!p) return;
    if (!complete) return setSheet(mode);
    if (!inStock) return openSnackbar({ text: "Phân loại này tạm hết hàng", type: "warning" });
    const vid = variation?.id || 0;
    const key = p.id + "-" + vid;
    const variant = p.attributes.map((a) => pick[a.name]).filter(Boolean).join(", ");
    const exist = cart.find((i) => i.key === key);
    const next = exist
      ? cart.map((i) => (i.key === key ? { ...i, qty: i.qty + qty, price, regular } : i))
      : [...cart, { key, id: p.id, variation_id: vid, name: decode(p.name), variant, img: variation?.img || p.img, price, regular, qty }];
    setCart(next);
    setSheet("");
    if (mode === "buy") nav("/checkout", { state: { only: key } });
    else openSnackbar({ text: "Đã thêm vào giỏ hàng", type: "success", duration: 1500 });
  };

  if (error && !p) return <Page><TopBar title="Sản phẩm" /><ErrorBox msg={error} retry={reload} /></Page>;
  if (loading || !p) return (
    <Page><div className="aspect-square sk" /><div className="p-4 space-y-3"><div className="h-6 sk rounded-lg w-1/2" /><div className="h-5 sk rounded-lg" /><div className="h-5 w-2/3 sk rounded-lg" /></div></Page>
  );

  const gallery = [variation?.img, ...p.gallery].filter((x, i, a) => x && a.indexOf(x) === i) as string[];
  const off = regular > price ? Math.round((1 - price / regular) * 100) : 0;
  const count = cart.reduce((s, i) => s + i.qty, 0);

  const picker = (
    <div className="space-y-4">
      {p.attributes.map((a) => (
        <div key={a.name}>
          <p className="text-[13px] font-bold text-ink mb-2">{a.name}</p>
          <div className="flex flex-wrap gap-2">
            {a.options.map((o) => (
              <button key={o} className={"opt" + (pick[a.name] === o ? " on" : "")}
                onClick={() => setPick({ ...pick, [a.name]: o })}>{o}</button>
            ))}
          </div>
        </div>
      ))}
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-bold text-ink">Số lượng</p>
        <div className="qty">
          <button onClick={() => setQty(Math.max(1, qty - 1))}><IMinus size={16} /></button>
          <span>{qty}</span>
          <button onClick={() => setQty(Math.min(99, qty + 1))}><IPlus size={16} /></button>
        </div>
      </div>
    </div>
  );

  const back = (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5-7 7 7 7" /></svg>
  );

  return (
    <Page className="pb-28" onScroll={(e: any) => setSolid(e.currentTarget.scrollTop > 240)}>
      <div className={"pd-top" + (solid ? " solid" : "")}>
        <button className="ic-btn glass" onClick={() => nav(-1)} aria-label="Quay lại">{back}</button>
        {solid && <p className="flex-1 mx-3 self-center text-[14px] font-bold truncate">{decode(p.name)}</p>}
        <button className="ic-btn glass" onClick={() => nav("/cart")} aria-label="Giỏ hàng">
          <ICart size={20} />{count > 0 && <b className="bnav-badge !top-[-4px] !right-[-4px]">{count}</b>}
        </button>
      </div>

      <div className="pd-gallery">
        <Swiper loop={gallery.length > 1} dots={false} afterChange={(i: number) => setSlide(i)}>
          {gallery.map((g) => <Swiper.Slide key={g}><img src={g} alt="" className="w-full aspect-square object-cover" /></Swiper.Slide>)}
        </Swiper>
        {gallery.length > 1 && <span className="pd-count">{(slide % gallery.length) + 1}/{gallery.length}</span>}
      </div>

      <div className="pd-sheet">
        {off > 0 && (
          <div className="flashbar mb-3">
            <IBolt size={18} className="text-[#FFE45C] bolt" />
            <b className="italic font-black tracking-tight">FLASH SALE</b>
            <span className="ml-auto text-[12px] font-semibold flex items-center gap-1.5">Kết thúc sau <b className="cd">{mmss(left)}</b></span>
          </div>
        )}
        <div className="card">
          <div className="flex items-center gap-2">
            <Price price={complete || p.type !== "variable" ? price : p.price} regular={regular}
              max={!complete && p.type === "variable" ? p.max_price : undefined} big />
            {off > 0 && <span className="tag-off">-{off}%</span>}
          </div>
          <h1 className="text-[17px] font-bold text-ink leading-snug mt-2 tracking-tight">{decode(p.name)}</h1>
          <div className="flex items-center gap-3 text-[12px] text-muted mt-2">
            {p.rating > 0 && <span className="flex items-center gap-1"><IStar size={14} className="text-[#E89B00]" /><b className="text-ink">{p.rating.toFixed(1)}</b> · {p.reviews} đánh giá</span>}
            {p.sold && <span>Đã bán <b className="text-ink">{p.sold}</b></span>}
          </div>
          <div className="usp no-sb mt-3">
            <span>✓ Chính hãng Home Care</span><span>✓ COD hoặc chuyển khoản</span><span>✓ Tư vấn qua Zalo</span>
          </div>
        </div>

        {p.type === "variable" && (
          <div className="card mt-3">
            {p.attributes.map((a) => (
              <div key={a.name} className="mb-3">
                <p className="text-[13px] font-bold text-ink mb-2">{a.name}</p>
                <div className="flex flex-wrap gap-2">
                  {a.options.map((o) => (
                    <button key={o} className={"opt" + (pick[a.name] === o ? " on" : "")} onClick={() => setPick({ ...pick, [a.name]: o })}>{o}</button>
                  ))}
                </div>
              </div>
            ))}
            <p className="text-[12px] text-muted">{complete ? (inStock ? "Còn hàng" : "Tạm hết hàng") : "Chọn phân loại để xem giá"}</p>
          </div>
        )}

        <div className="card mt-3 space-y-2.5 text-[13px]">
          <div className="flex gap-3"><span className="w-8 h-8 rounded-xl bg-brand-soft text-brand grid place-items-center shrink-0"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h11v10H3zM14 9h4l3 3.5V16h-7" /><circle cx="7" cy="17.5" r="1.8" /><circle cx="17.5" cy="17.5" r="1.8" /></svg></span><span className="flex-1 pt-1.5 text-ink">Nhân viên gọi báo phí ship trước khi giao</span></div>
          <div className="flex gap-3"><span className="w-8 h-8 rounded-xl bg-brand-soft text-brand grid place-items-center shrink-0"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="M3 10h18M7 15h3" /></svg></span><span className="flex-1 pt-1.5 text-ink">Thanh toán khi nhận hàng hoặc chuyển khoản</span></div>
        </div>

        {p.short && <div className="card mt-3 rich" dangerouslySetInnerHTML={{ __html: p.short }} />}

      {p.desc && (
        <div className="card mt-3 !pb-1">
          <p className="font-extrabold text-ink mb-2 text-[16px] tracking-tight">Mô tả sản phẩm</p>
          <div className={"rich relative " + (more ? "" : "max-h-[360px] overflow-hidden")} dangerouslySetInnerHTML={{ __html: p.desc }} />
          {!more && <div className="h-14 -mt-14 relative bg-gradient-to-t from-white to-transparent" />}
          <button className="w-full py-2.5 text-brand font-bold text-[13px]" onClick={() => setMore(!more)}>{more ? "Thu gọn" : "Xem thêm"}</button>
        </div>
      )}

      {p.related.length > 0 && (
        <div className="mt-6">
          <div className="sec-h"><h2>Có thể mẹ cũng thích</h2></div>
          <ProductGrid items={p.related} />
        </div>
      )}
      </div>

      <div className="buybar">
        <button className="buybar-ic" onClick={() => chatOA("Mình muốn tư vấn: " + decode(p.name))}><IChat size={20} /><span>Chat</span></button>
        <button className="buybar-cart" onClick={() => add("cart")}>Thêm vào giỏ</button>
        <button className="buybar-buy btn-coral" onClick={() => add("buy")}>Mua ngay</button>
      </div>

      <Sheet visible={!!sheet} onClose={() => setSheet("")} autoHeight mask handler swipeToClose>
        <div className="px-4 pb-5 pt-2">
          <div className="flex gap-3 mb-4">
            <img src={variation?.img || p.img} alt="" className="w-20 h-20 rounded-lg object-cover border border-[#EEF0F2]" />
            <div className="pt-1">
              <Price price={complete ? price : p.price} regular={complete ? regular : undefined} max={!complete ? p.max_price : undefined} />
              <p className="text-[12px] text-muted mt-1">{complete ? (inStock ? "Còn hàng" : "Tạm hết hàng") : "Vui lòng chọn phân loại"}</p>
              {complete && <p className="text-[12px] text-ink mt-0.5">Tạm tính: <b>{vnd(price * qty)}</b></p>}
            </div>
          </div>
          {picker}
          <button className={"btn-main mt-5" + (sheet === "buy" ? " btn-coral" : "")} disabled={!complete} onClick={() => add(sheet === "buy" ? "buy" : "cart")}>
            {sheet === "buy" ? "Mua ngay" : "Thêm vào giỏ hàng"}
          </button>
        </div>
      </Sheet>
    </Page>
  );
}
