import { authorize, followOA, getPhoneNumber, getSetting, getUserInfo, openChat, openPhone } from "zmp-sdk";
import { api } from "@/api";
import { HOTLINE, OA_ID } from "@/config";

export interface Contact {
  name: string;
  phone: string;
}

// Xin quyền tên + SĐT trong MỘT lần hỏi, rồi lấy cả hai.
// Khách từ chối phần nào thì phần đó để trống cho khách tự gõ.
export async function getContact(ask: boolean): Promise<Contact> {
  const out: Contact = { name: "", phone: "" };
  let granted: Record<string, boolean | undefined> = {};
  try {
    granted = (await getSetting({})).authSetting || {};
  } catch {}
  try {
    const need = ["scope.userInfo", "scope.userPhonenumber"].filter((s) => !granted[s]) as any[];
    if (need.length && ask) granted = { ...granted, ...(await authorize({ scopes: need })) };
  } catch {}
  if (granted["scope.userInfo"]) {
    try {
      out.name = (await getUserInfo({})).userInfo.name || "";
    } catch {}
  }
  if (granted["scope.userPhonenumber"]) {
    try {
      const { token } = await getPhoneNumber({});
      if (token) out.phone = (await api.phone(token)).phone || "";
    } catch {}
  }
  return out;
}

export const chatOA = (message?: string) =>
  openChat({ type: "oa", id: OA_ID, message }).catch(() => {});

export const follow = () => followOA({ id: OA_ID }).catch(() => {});

export const callHotline = () => openPhone({ phoneNumber: HOTLINE }).catch(() => {});
