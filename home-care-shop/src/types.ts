export interface Product {
  id: number;
  name: string;
  img: string;
  price: number;
  regular: number;
  max_price?: number;
  off: number;
  sold: string;
  rating: number;
  reviews: number;
  type: "simple" | "variable";
  in_stock: boolean;
}

export interface Variation {
  id: number;
  attrs: Record<string, string>;
  price: number;
  regular: number;
  img?: string;
  in_stock: boolean;
}

export interface ProductDetail extends Product {
  gallery: string[];
  short: string;
  desc: string;
  attributes: { name: string; options: string[] }[];
  variations: Variation[];
  related: Product[];
  link: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  img: string;
  count: number;
}

export interface CartItem {
  key: string;
  id: number;
  variation_id: number;
  name: string;
  variant: string;
  img: string;
  price: number;
  regular: number;
  qty: number;
}

export interface Order {
  id: number;
  number: string;
  date: string;
  status: string;
  status_label: string;
  total: number;
  payment: string;
  items: { name: string; qty: number; img: string }[];
}
