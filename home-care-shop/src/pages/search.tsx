import { useEffect, useState } from "react";
import { Page, useNavigate } from "zmp-ui";
import { store } from "@/utils";
import { ProductList } from "@/pages/category";
import { ISearch } from "@/components/icons";

const HINTS = ["Dầu gội gừng nghệ", "Kem hăm", "Nước tắm bé", "Kem nứt đầu ti", "Ngâm chân"];

export default function SearchPage() {
  const nav = useNavigate();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [recent, setRecent] = useState<string[]>(store.get("hc_recent", []));

  // Gõ xong 0,4 giây mới tìm
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 400);
    return () => clearTimeout(t);
  }, [text]);

  const commit = (v: string) => {
    setText(v);
    setQ(v);
    const next = [v, ...recent.filter((r) => r !== v)].slice(0, 6);
    setRecent(next);
    store.set("hc_recent", next);
  };

  return (
    <Page className="">
      <div className="topbar gap-2">
        <button className="ic-btn shrink-0" onClick={() => nav(-1)} aria-label="Quay lại">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5-7 7 7 7" /></svg>
        </button>
        <label className="flex-1 flex items-center gap-2 bg-white shadow-[0_2px_10px_rgba(23,37,47,.08)] rounded-2xl px-3.5 h-11">
          <ISearch size={17} className="text-muted" />
          <input autoFocus value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && text.trim() && commit(text.trim())}
            placeholder="Tìm sản phẩm" className="flex-1 bg-transparent outline-none text-[14px]" enterKeyHint="search" />
          {text && <button className="text-muted text-lg leading-none" onClick={() => setText("")}>×</button>}
        </label>
      </div>
      {q.length >= 2 ? (
        <div className="p-3"><ProductList query={{ q, sort: "best" }} /></div>
      ) : (
        <div className="p-4 space-y-5">
          {recent.length > 0 && (
            <div>
              <p className="text-[13px] font-bold text-ink mb-2">Tìm gần đây</p>
              <div className="flex flex-wrap gap-2">{recent.map((r) => <button key={r} className="chip" onClick={() => commit(r)}>{r}</button>)}</div>
            </div>
          )}
          <div>
            <p className="text-[13px] font-bold text-ink mb-2">Gợi ý</p>
            <div className="flex flex-wrap gap-2">{HINTS.map((r) => <button key={r} className="chip" onClick={() => commit(r)}>{r}</button>)}</div>
          </div>
        </div>
      )}
    </Page>
  );
}
