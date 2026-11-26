import { useEffect, useRef, useState } from "react";
import { useAtomValue } from "jotai";
import { useLocation, useNavigate } from "zmp-ui";
import { cartCountAtom } from "@/state";
import { IBox, ICart, IGrid, IHome } from "@/components/icons";

const TABS = [
  { path: "/", label: "Trang chủ", Icon: IHome },
  { path: "/category", label: "Danh mục", Icon: IGrid },
  { path: "/cart", label: "Giỏ hàng", Icon: ICart },
  { path: "/orders", label: "Đơn hàng", Icon: IBox },
];

export default function BottomNav() {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const count = useAtomValue(cartCountAtom);
  // Số trên giỏ nảy lên mỗi khi thêm hàng
  const [bump, setBump] = useState(false);
  const prev = useRef(count);
  useEffect(() => {
    if (count > prev.current) {
      setBump(true);
      const t = setTimeout(() => setBump(false), 450);
      prev.current = count;
      return () => clearTimeout(t);
    }
    prev.current = count;
    return undefined;
  }, [count]);

  if (!TABS.some((t) => t.path === pathname)) return null;
  return (
    <nav className="bnav">
      {TABS.map(({ path, label, Icon }) => {
        const on = pathname === path;
        return (
          <button key={path} className={"bnav-i" + (on ? " on" : "")}
            onClick={() => !on && nav(path, { animate: false, replace: true })}>
            <span className="relative">
              <Icon size={22} w={on ? 2.3 : 1.8} />
              {path === "/cart" && count > 0 && <b className={"bnav-badge" + (bump ? " bump" : "")}>{count > 99 ? "99+" : count}</b>}
            </span>
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
