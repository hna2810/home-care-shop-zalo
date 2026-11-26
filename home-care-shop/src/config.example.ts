// Sao chép file này thành config.local.ts rồi điền giá trị của cửa hàng.
// config.local.ts đã có trong .gitignore, không đưa lên Git.

// API của plugin hc-zalo-shop trên WordPress: https://<domain>/wp-json/hc/v1/za
export const API = "https://example.com/wp-json/hc/v1/za";
// ID Zalo Official Account (dùng cho Quan tâm OA / Chat OA)
export const OA_ID = "YOUR_OA_ID";
export const HOTLINE = "19000000";
export const HOTLINE_TEXT = "1900 0000";
export const WEBSITE = "https://example.com";
export const BRANCHES = [
  { name: "Cơ sở 1", address: "Địa chỉ cơ sở 1" },
  { name: "Cơ sở 2", address: "Địa chỉ cơ sở 2" },
];
export const HOTLINES = [
  { number: "1900 0000", label: "Tổng đài hỗ trợ" },
  { number: "0900 000 000", label: "Hotline tư vấn" },
];
export const COMPANY = {
  name: "TÊN CÔNG TY",
  address: "Địa chỉ công ty",
  email: "email@example.com",
};
