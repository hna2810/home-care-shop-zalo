import { useCallback, useEffect, useState } from "react";
import { store } from "@/utils";

// Tải dữ liệu đơn giản, có cache trong phiên để quay lại trang không phải chờ.
// Các key trong PERSIST còn được lưu vào máy: lần mở app sau hiện ngay, rồi tải bản mới ở nền.
const cache = new Map<string, any>();
const PERSIST = ["home", "cats", "picks-best"];
export const STORE_KEY = "hc_cache_v2";
const saved = store.get<Record<string, any>>(STORE_KEY, {});
Object.keys(saved).forEach((k) => PERSIST.includes(k) && cache.set(k, saved[k]));
const persist = (k: string, v: any) => {
  if (!PERSIST.includes(k)) return;
  const all = store.get<Record<string, any>>(STORE_KEY, {});
  all[k] = v;
  store.set(STORE_KEY, all);
};

export function useLoad<T>(key: string, fn: () => Promise<T>) {
  const [data, setData] = useState<T | undefined>(cache.get(key));
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!cache.has(key));

  const run = useCallback(() => {
    setError("");
    if (!cache.has(key)) setLoading(true);
    fn()
      .then((d) => {
        cache.set(key, d);
        persist(key, d);
        setData(d);
      })
      .catch((e) => setError(e.message || "Lỗi kết nối"))
      .then(() => setLoading(false));
  }, [key]);

  useEffect(run, [run]);
  return { data, error, loading, reload: run };
}

export const clearCache = (prefix: string) => {
  for (const k of Array.from(cache.keys())) if (k.startsWith(prefix)) cache.delete(k);
};
