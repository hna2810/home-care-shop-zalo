import { useState } from "react";
import { useAtomValue } from "jotai";
import { Page, Swiper, useNavigate } from "zmp-ui";
import { api } from "@/api";
import { useLoad } from "@/hooks";
import { cartCountAtom } from "@/state";
import { Category, Product } from "@/types";
import { decode, vnd } from "@/utils";
import { follow } from "@/zalo";
import logo from "@/static/logo.webp";
import CatIcon from "@/components/cat-icon";
import { Countdown, ErrorBox, GridSkeleton, Price, ProductGrid } from "@/components/ui";
import { IBolt, ICart, IChat, IChevron, ISearch } from "@/components/icons";

interface Home {
  banners: { img: string; link: string }[];
  flash: Product[];
  best: Product[];
  cats: Category[];
}

const greet = () => {
  const h = new Date().getHours();
  return h < 11 ? "Chào buổi sáng" : h < 14 ? "Chào buổi trưa" : h < 18 ? "Chào buổi chiều" : "Chào buổi tối";
};

const TABS = [
  { k: "best", label: "Bán chạy" },
  { k: "new", label: "Mới về" },
  { k: "price_asc", label: "Giá tốt" },
];

function Picks() {
  const [tab, setTab] = useState("best");
  const { data, loading } = useLoad<any>("picks-" + tab, () => api.products({ sort: tab, page: 1 }));
  return (
    <>
      <div className="seg">
        {TABS.map((t) => <button key={t.k} className={tab === t.k ? "on" : ""} onClick={() => setTab(t.k)}>{t.label}</button>)}
      </div>
      {loading && !data ? <GridSkeleton n={4} /> : <ProductGrid key={tab} items={data?.items || []} />}
    </>
  );
}

export default function HomePage() {
  const nav = useNavigate();
  const count = useAtomValue(cartCountAtom);
  const { data: raw, error, loading, reload } = useLoad<Home>("home", api.home);
  // Dữ liệu cũ/thiếu trường không được làm sập trang
  const data: Home | undefined = raw ? { banners: raw.banners || [], flash: raw.flash || [], best: raw.best || [], cats: raw.cats || [] } : undefined;

  const go = (link: string) => {
    // link dạng "product:123" | "cat:slug" | "sale" | ""
    if (link === "sale") nav("/category?sale=1");
    else if (link.startsWith("product:")) nav("/product/" + link.slice(8));
    else if (link.startsWith("cat:")) nav("/category?c=" + link.slice(4));
  };

  return (
    <Page className="page-tab">
      <div className="hero">
        <div className="relative z-[1] flex items-center gap-3">
          <img src={logo} alt="" className="w-11 h-11 rounded-[14px] ring-2 ring-white/40 shadow-lg" />
          <div className="flex-1 leading-tight">
            <p className="hello">{greet()}, mẹ!</p>
            <p className="hello-big">Home Care Shop</p>
          </div>
          <button className="ic-btn glass !bg-white/15 !text-white !shadow-none" onClick={() => nav("/cart", { animate: false })} aria-label="Giỏ hàng">
            <ICart size={21} />
            {count > 0 && <b className="bnav-badge !top-[-3px] !right-[-3px] !border-[#12899c]">{count}</b>}
          </button>
        </div>
        <p className="relative z-[1] text-[13px] font-medium mt-3 mb-3">Chăm sóc mẹ & bé bằng thảo mộc, chính hãng từ 2008</p>
        <button className="search-pill" onClick={() => nav("/search")}>
          <ISearch size={19} className="text-brand" /> <span>Tìm dầu gội, kem bôi, nước tắm bé…</span>
          <span className="search-go">Tìm</span>
        </button>
        <svg className="hero-wave" viewBox="0 0 390 46" preserveAspectRatio="none"><path d="M0 30C70 6 130 4 195 22s125 22 195-4v28H0z" fill="currentColor" /></svg>
      </div>

      {error && !data ? <ErrorBox msg={error} retry={reload} /> : (
        <>
          <div className="banner-wrap">
            {loading && !data ? <div className="aspect-[16/7] sk" /> : data!.banners.length > 0 ? (
              <Swiper autoplay duration={4500} loop={data!.banners.length > 1} dots={data!.banners.length > 1}>
                {data!.banners.map((b, i) => (
                  <Swiper.Slide key={i}><img src={b.img} alt="" className="w-full aspect-[16/7] object-cover block" onClick={() => go(b.link)} /></Swiper.Slide>
                ))}
              </Swiper>
            ) : <div className="aspect-[16/7] bg-brand-soft" />}
          </div>

          <div className="trust fade-up" style={{ animationDelay: "80ms" }}>
            <div><i><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z" /><path d="m8.5 12 2.5 2.5 4.5-5" /></svg></i>Chính hãng<br />100%</div>
            <div><i><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 19C5 10 10 5 19 4.5 19 13.5 14 19 5 19z" /><path d="M5 19c3-4.5 6-7.5 10-10" /></svg></i>Thảo mộc<br />lành tính</div>
            <div><i><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20s-7-4.3-7-9.3A4 4 0 0 1 12 8a4 4 0 0 1 7 2.7C19 15.7 12 20 12 20z" /></svg></i>Tin dùng<br />từ 2008</div>
          </div>

          {data && data.cats.length > 0 && (
            <div className="sec fade-up" style={{ animationDelay: "140ms" }}>
              <div className="sec-h"><h2>Mẹ cần gì hôm nay?</h2><button onClick={() => nav("/category", { animate: false, replace: true })}>Tất cả <IChevron size={15} /></button></div>
              <div className="cats">
                {data.cats.slice(0, 10).map((c) => (
                  <button key={c.id} className="cat-chip" onClick={() => nav("/category?c=" + c.slug)}>
                    <CatIcon slug={c.slug} />
                    <span className="line-clamp-2">{decode(c.name).replace(/^Chăm sóc /i, "").replace(/^\w/, (x) => x.toUpperCase())}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {data && data.flash.length > 0 && (
            <div className="sec fade-up" style={{ animationDelay: "200ms" }}>
              <div className="flash">
                <div className="relative z-[1] flex items-center gap-1.5 px-3.5 pt-4 pb-3">
                  <IBolt size={22} className="text-[#FFE45C] bolt" />
                  <span className="flash-title whitespace-nowrap">FLASH SALE</span>
                  <Countdown />
                  <button className="ml-auto text-white text-[12px] font-bold flex items-center whitespace-nowrap shrink-0" onClick={() => nav("/category?sale=1")}>
                    Tất cả <IChevron size={14} />
                  </button>
                </div>
                <div className="flex gap-2.5 overflow-x-auto no-sb px-4 pb-4">
                  {data.flash.map((p) => (
                    <button key={p.id} className="flash-i" onClick={() => nav("/product/" + p.id)}>
                      <div className="relative">
                        <img src={p.img} alt="" className="w-full aspect-square object-cover" />
                        {p.off > 0 && <span className="pcard-off !top-1.5 !left-1.5">-{p.off}%</span>}
                      </div>
                      <div className="pt-2 px-0.5"><Price price={p.price} /></div>
                      {p.regular > p.price && <p className="text-[11px] text-muted line-through px-0.5">{vnd(p.regular)}</p>}
                      <div className="sold-bar">{p.sold ? "Đã bán " + p.sold : "Giá sốc hôm nay"}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="sec">
            <div className="sec-h"><h2>Gợi ý cho mẹ<small>Được nhiều mẹ tin chọn nhất</small></h2></div>
            <Picks />
            <button className="btn-outline w-full mt-3" onClick={() => nav("/category", { animate: false, replace: true })}>Xem tất cả sản phẩm</button>
          </div>

          <div className="sec">
            <div className="oa-card">
              <img src={logo} alt="" className="w-12 h-12 rounded-2xl ring-2 ring-white/40" />
              <div className="flex-1 min-w-0">
                <p className="font-extrabold text-[15px]">Quan tâm Home Care</p>
                <p className="text-[12px] text-white/95">Nhận ưu đãi riêng và mẹo chăm con</p>
              </div>
              <button className="btn-sm" onClick={follow}>Quan tâm</button>
            </div>
            <button className="w-full card flex items-center gap-3 text-left mt-3" onClick={() => nav("/contact")}>
              <span className="w-10 h-10 grid place-items-center rounded-2xl bg-brand-soft text-brand"><IChat size={20} /></span>
              <span className="flex-1"><b className="text-[14px] text-ink block">Cần tư vấn?</b><span className="text-[12px] text-muted">Chat Zalo, gọi hotline, xem 2 cơ sở</span></span>
              <IChevron size={18} className="text-muted" />
            </button>
          </div>
        </>
      )}
    </Page>
  );
}
