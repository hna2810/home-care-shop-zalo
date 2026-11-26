// Icon minh họa cho từng danh mục (vẽ tay bằng SVG, nét tròn mềm)
const P = {
  mom: (
    <>
      <circle cx="16" cy="9" r="4" />
      <path d="M8 27c0-6 3.5-10 8-10s8 4 8 10" />
      <path d="M13 21.5c1.8 1.6 4.2 1.6 6 0" />
      <path d="M23.5 6.5c1.2-1.4 3.4-.8 3.4 1 0 1.6-2.2 2.8-3.4 3.6-1.2-.8-3.4-2-3.4-3.6 0-1.8 2.2-2.4 3.4-1z" fill="currentColor" stroke="none" opacity=".55" />
    </>
  ),
  baby: (
    <>
      <circle cx="16" cy="17" r="9" />
      <path d="M16 8c-1.5-2.5 1-4 2.5-2.8" />
      <circle cx="12.6" cy="16.5" r="1" fill="currentColor" stroke="none" />
      <circle cx="19.4" cy="16.5" r="1" fill="currentColor" stroke="none" />
      <path d="M13.5 20.5c1.4 1.2 3.6 1.2 5 0" />
    </>
  ),
  bump: (
    <>
      <circle cx="14" cy="7" r="3.2" />
      <path d="M12 11.5c-2 2-2.5 6-1 9.5l1 6M15.5 11.5c1 1.5 1.2 3 .8 4" />
      <path d="M16.3 15.5c4.5 0 7 2.6 7 5.4s-2.7 4.6-7.5 4.4" />
      <path d="M19.5 20.3c.6-.7 1.8-.4 1.8.5s-1.2 1.5-1.8 1.9c-.6-.4-1.8-1-1.8-1.9s1.2-1.2 1.8-.5z" fill="currentColor" stroke="none" opacity=".55" />
    </>
  ),
  face: (
    <>
      <path d="M16 5c5.5 0 9 4.4 9 10.5S21 27 16 27 7 21.6 7 15.5 10.5 5 16 5z" />
      <path d="M12 14.5h1.5M18.5 14.5H20M13.5 20c1.5 1 3.5 1 5 0" />
      <path d="M25.5 4.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z" fill="currentColor" stroke="none" />
    </>
  ),
  hair: (
    <>
      <path d="M16 4.5c3.5 5 7.5 9.4 7.5 14a7.5 7.5 0 0 1-15 0c0-4.6 4-9 7.5-14z" />
      <path d="M12.5 19c.3 2 1.6 3.4 3.5 3.8" />
    </>
  ),
  lion: (
    <>
      <path d="M16 4l2.4 2.6 3.4-.9.6 3.5 3.3 1.3-1.4 3.2 2 2.9-3 1.9.2 3.5-3.5.1-1.4 3.2-3-1.8-3 1.8-1.4-3.2-3.5-.1.2-3.5-3-1.9 2-2.9-1.4-3.2 3.3-1.3.6-3.5 3.4.9z" />
      <circle cx="16" cy="15.5" r="5.2" />
      <circle cx="14.2" cy="14.8" r=".8" fill="currentColor" stroke="none" />
      <circle cx="17.8" cy="14.8" r=".8" fill="currentColor" stroke="none" />
      <path d="M15 17.6h2l-1 1z" fill="currentColor" />
    </>
  ),
  leaf: (
    <>
      <path d="M7 25C7 13 14 6.5 26 6c0 12-6.5 19-19 19z" />
      <path d="M7 25c4-6 8-10 13-13" />
    </>
  ),
  steam: (
    <>
      <path d="M6 18h20l-1.5 6.5a3 3 0 0 1-3 2.5h-11a3 3 0 0 1-3-2.5z" />
      <path d="M11 14c-1.5-2 1.5-3.5 0-5.5M16 14c-1.5-2 1.5-3.5 0-5.5M21 14c-1.5-2 1.5-3.5 0-5.5" />
    </>
  ),
  gift: (
    <>
      <rect x="6" y="12" width="20" height="14" rx="2" />
      <path d="M4.5 9.5h23v3h-23zM16 9.5V26" />
      <path d="M16 9.5c-1.5-4-6.5-5-6.5-2 0 1.8 3 2 6.5 2zM16 9.5c1.5-4 6.5-5 6.5-2 0 1.8-3 2-6.5 2z" />
    </>
  ),
  home: (
    <>
      <path d="M5 15 16 6l11 9" />
      <path d="M8 13v13h16V13" />
      <path d="M16 23.5s-4-2.4-4-5.2a2.1 2.1 0 0 1 4-1 2.1 2.1 0 0 1 4 1c0 2.8-4 5.2-4 5.2z" fill="currentColor" stroke="none" opacity=".6" />
    </>
  ),
};

const RULES: [RegExp, keyof typeof P, string, string][] = [
  [/sau-sinh/, "mom", "#FFE9E4", "#C2412D"],
  [/me-bau/, "bump", "#FFF0D9", "#A86410"],
  [/cham-soc-be|-be$/, "baby", "#E3F4FF", "#1F6BA8"],
  [/da-mat|cham-soc-da/, "face", "#FCE7F3", "#AD2F69"],
  [/toc/, "hair", "#E8F7EE", "#237A48"],
  [/bon-bon/, "lion", "#FFF6CC", "#946B00"],
  [/co-the/, "leaf", "#E6F6F4", "#14736C"],
  [/xong|tam-goi/, "steam", "#EEF0FF", "#4A51BF"],
  [/qua/, "gift", "#FFE8EC", "#B82F4B"],
  [/gia-dinh|sinh-khi/, "home", "#F1EBFF", "#6443BF"],
  [/cham-soc-me/, "mom", "#FFE9E4", "#C2412D"],
];

export const catColor = (slug: string) => {
  const r = RULES.find(([re]) => re.test(slug));
  return r ? { bg: r[2], fg: r[3] } : { bg: "#E6F6F4", fg: "#14736C" };
};

export default function CatIcon({ slug, size = 30, className = "" }: { slug: string; size?: number; className?: string }) {
  const r = RULES.find(([re]) => re.test(slug)) || [null, "leaf", "#E6F6F4", "#14736C"];
  return (
    <span className={"cat-ic " + className} style={{ background: r[2], color: r[3] }}>
      <svg viewBox="0 0 32 32" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        {P[r[1] as keyof typeof P]}
      </svg>
    </span>
  );
}
