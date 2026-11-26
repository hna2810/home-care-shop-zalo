import { atom } from "jotai";
import { CartItem } from "@/types";
import { store } from "@/utils";

const base = atom<CartItem[]>(store.get<CartItem[]>("hc_cart", []));

export const cartAtom = atom(
  (get) => get(base),
  (_get, set, next: CartItem[]) => {
    set(base, next);
    store.set("hc_cart", next);
  }
);

export const cartCountAtom = atom((get) => get(base).reduce((s, i) => s + i.qty, 0));
export const cartTotalAtom = atom((get) => get(base).reduce((s, i) => s + i.qty * i.price, 0));
