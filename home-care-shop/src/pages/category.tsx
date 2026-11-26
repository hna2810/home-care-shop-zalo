import { useEffect, useRef, useState } from "react";
import { Page, useNavigate, useSearchParams } from "zmp-ui";
import { api } from "@/api";
import { useLoad } from "@/hooks";
import { Category, Product } from "@/types";
import { decode } from "@/utils";
import CatIcon, { catColor } from "@/components/cat-icon";
import { Countdown, ErrorBox, GridSkeleton, ProductGrid } from "@/components/ui";
import { IBolt, IGrid, ISearch } from "@/components/icons";

const SORTS = [
  { k: "best", label: "Bán chạy" },
  { k: "new", label: "Mới nhất" },
  { k: "price_asc", label: "Giá ↑" },
  { k: "price_desc", label: "Giá ↓" },
];

export function ProductList({ query, onTotal }: { query: Record<string, string>; onTotal?: (n: number) => void }) {
  const [items, setItems] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const key = JSON.stringify(query);
  const sentinel = useRef<HTMLDivElement>(null);

  const load = (p: number) => {
    setLoading(true);
    setError("");
    api.products({ ...query, page: p })
      .then((r) => {
        setItems((old) => (p === 1 ? r.items || [] : [...old, ...(r.items || [])]));
        setPages(r.pages || 1);
        setPage(p);
        if (p === 1) onTotal?.(r.total || 0);
      })
      .catch((e) => setError(e.message))
      .then(() => setLoading(false));
  };

  useEffect(() => {
    setItems([]);
    load(1);
  }, [key]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => {
      if (e[0].isIntersecting && !loading && page < pages) load(page + 1);
    }, { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, [loading, page, pages, key]);

  if (error && !items.length) return <ErrorBox msg={error} retry={() => load(1)} />;
  return (
    <>
      {items.length > 0 && <ProductGrid items={items} flash={query.sale === "1"} />}
      {loading && <div className={items.length ? "mt-3" : ""}><GridSkeleton n={items.length ? 2 : 6} /></div>}
      {!loading && !items.length && <p className="text-center text-muted text-sm py-12">Chưa có sản phẩm phù hợp</p>}
      <div ref={sentinel} className="h-4" />
    </>
  );
}

export default function CategoryPage() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const cats = useLoad<Category[]>("cats", api.categories);
  const [cat, setCat] = useState(params.get("c") || "");
  const [sort, setSort] = useState(params.get("sort") || "best");
  const [sale, setSale] = useState(params.get("sale") === "1");
  const [total, setTotal] = useState<number | null>(null);
  const railRef = useRef<HTMLDivElement>(null);

  const query: Record<string, string> = { sort };
  if (cat) query.cat = cat;
  if (sale) query.sale = "1";

  const catList: Category[] = Array.isArray(cats.data) ? cats.data : [];
  const current = catList.find((c) => c.slug === cat);
  const color = current ? catColor(current.slug) : null;

  // Đưa ô đang chọn vào giữa thanh cuộn
  useEffect(() => {
    const el = railRef.current?.querySelector(".crail-i.on") as HTMLElement | null;
    el?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [cat, sale, cats.data]);

  const pick = (slug: string, s = false) => {
    setCat(slug);
    setSale(s);
    setTotal(null);
  };

  return (
    <Page className="page-tab">
      <div className="cat-head">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <p className="text-[12.5px] font-semibold text-white/90">Home Care Shop</p>
            <h1 className="text-[24px] font-extrabold tracking-tight leading-tight text-white">Danh mục</h1>
          </div>
          <button className="ic-btn glass !bg-white/15 !text-white !shadow-none" onClick={() => nav("/search")} aria-label="Tìm kiếm"><ISearch size={20} /></button>
        </div>
        <div ref={railRef} className="crail no-sb">
          <button className={"crail-i" + (!cat && !sale ? " on" : "")} onClick={() => pick("")}>
            <span className="cat-ic" style={{ background: "#E3F5F7", color: "#0B5F6D" }}><IGrid size={24} /></span>
            <span>Tất cả</span>
          </button>
          <button className={"crail-i" + (sale ? " on" : "")} onClick={() => pick("", true)}>
            <span className="cat-ic" style={{ background: "#FFE4D9", color: "#B8301F" }}><IBolt size={24} /></span>
            <span>Flash Sale</span>
          </button>
          {catList.map((c) => (
            <button key={c.id} className={"crail-i" + (cat === c.slug ? " on" : "")} onClick={() => pick(c.slug)}>
              <CatIcon slug={c.slug} size={26} />
              <span className="line-clamp-2">{decode(c.name)}</span>
            </button>
          ))}
          {cats.loading && !cats.data && [0, 1, 2, 3].map((i) => <span key={i} className="crail-i"><span className="cat-ic sk" /></span>)}
        </div>
      </div>

      <div className="px-3.5 -mt-6 relative z-[1]">
        {sale ? (
          <div className="cat-hero flash">
            <span className="cat-ic relative z-[1]" style={{ background: "rgba(255,255,255,.2)", color: "#FFE45C" }}><IBolt size={28} className="bolt" /></span>
            <div className="flex-1 relative z-[1]">
              <p className="text-white font-black italic text-[18px] tracking-tight">FLASH SALE</p>
              <p className="text-white text-[12px] font-semibold flex items-center gap-1.5 mt-0.5">Kết thúc sau <Countdown /></p>
            </div>
          </div>
        ) : (
          <div className="cat-hero" style={{ background: color ? color.bg : "#fff" }}>
            {current ? <CatIcon slug={current.slug} size={30} /> : <span className="cat-ic" style={{ background: "#E3F5F7", color: "#0B5F6D" }}><IGrid size={26} /></span>}
            <div className="flex-1">
              <p className="font-extrabold text-[17px] tracking-tight" style={{ color: color ? color.fg : "#17252F" }}>{current ? decode(current.name) : "Tất cả sản phẩm"}</p>
              <p className="text-[12.5px] text-ink font-medium mt-0.5">{total === null ? "Đang tải…" : total + " sản phẩm chính hãng"}</p>
            </div>
          </div>
        )}

        <div className="seg mt-3 !mb-3">
          {SORTS.map((s) => (
            <button key={s.k} className={sort === s.k ? "on" : ""} onClick={() => setSort(s.k)}>{s.label}</button>
          ))}
        </div>

        <ProductList query={query} onTotal={setTotal} />
      </div>
    </Page>
  );
}
