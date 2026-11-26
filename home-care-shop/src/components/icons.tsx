// Icon nét mảnh, dùng chung
const S = (p: any) => (
  <svg viewBox="0 0 24 24" width={p.size || 22} height={p.size || 22} fill="none" stroke="currentColor"
    strokeWidth={p.w || 1.8} strokeLinecap="round" strokeLinejoin="round" className={p.className}>
    {p.children}
  </svg>
);
export const IHome = (p: any) => <S {...p}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h14V9.5" /><path d="M10 20v-5h4v5" /></S>;
export const IGrid = (p: any) => <S {...p}><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></S>;
export const ICart = (p: any) => <S {...p}><path d="M3 4h2l2.2 11h10.6L20 7.5H6.3" /><circle cx="9" cy="19.5" r="1.3" /><circle cx="17" cy="19.5" r="1.3" /></S>;
export const IBox = (p: any) => <S {...p}><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z" /><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" /></S>;
export const ISearch = (p: any) => <S {...p}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></S>;
export const IPhone = (p: any) => <S {...p}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></S>;
export const IChat = (p: any) => <S {...p}><path d="M4 5h16v11H9l-5 4z" /></S>;
export const IPin = (p: any) => <S {...p}><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></S>;
export const IBolt = (p: any) => <S {...p}><path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" fill="currentColor" stroke="none" /></S>;
export const IPlus = (p: any) => <S {...p}><path d="M12 5v14M5 12h14" /></S>;
export const IMinus = (p: any) => <S {...p}><path d="M5 12h14" /></S>;
export const ITrash = (p: any) => <S {...p}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></S>;
export const ICheck = (p: any) => <S {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></S>;
export const IStar = (p: any) => <S {...p}><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor" stroke="none" /></S>;
export const ICopy = (p: any) => <S {...p}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></S>;
export const IChevron = (p: any) => <S {...p}><path d="m9 5 7 7-7 7" /></S>;
