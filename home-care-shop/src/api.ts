import { getAccessToken } from "zmp-sdk";
import { API } from "@/config";

async function token(): Promise<string> {
  try {
    return (await getAccessToken({})) || "";
  } catch {
    return "";
  }
}

async function req<T>(path: string, opts: RequestInit = {}, auth = false): Promise<T> {
  const headers: Record<string, string> = {};
  if (opts.body) headers["Content-Type"] = "application/json";
  if (auth) headers["X-Zalo-Token"] = await token();
  const r = await fetch(API + path, { ...opts, headers: { ...headers, ...(opts.headers as any) } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data && data.message) || "Lỗi kết nối, vui lòng thử lại");
  return data as T;
}

export const api = {
  home: () => req<any>("/home"),
  categories: () => req<any>("/categories"),
  products: (q: Record<string, string | number>) =>
    req<any>("/products?" + new URLSearchParams(q as any).toString()),
  product: (id: number) => req<any>("/product/" + id),
  phone: (code: string) =>
    req<{ phone: string }>("/phone", { method: "POST", body: JSON.stringify({ code }) }, true),
  order: (body: any) => req<any>("/order", { method: "POST", body: JSON.stringify(body) }, true),
  myOrders: () => req<any>("/my-orders", {}, true),
  profile: () => req<any>("/profile", {}, true),
};
