import type { Metadata } from "next";
import { RealPriceSearch } from "@/components/real-price/real-price-search";
export const runtime = "edge";
export const metadata: Metadata = {
  title: "彰化縣實價登錄查詢｜勇美房屋",
  description: "查詢彰化縣買賣及預售屋實價登錄，依鄉鎮市區、標的、道路、地段、價格、坪數和屋齡篩選。",
  robots: { index: true, follow: true },
  alternates: { canonical: "https://good.m2.cc/real-price" },
  openGraph: {
    type: "website",
    locale: "zh_TW",
    url: "https://good.m2.cc/real-price",
    title: "彰化縣實價登錄查詢｜買賣與預售屋",
    description: "免費查詢彰化縣不動產買賣及預售屋成交資料，支援道路、地段與歷史成交查詢。歷年資料持續補齊。",
    images: [{ url: "https://good.m2.cc/images/social/real-price-og.png", width: 1200, height: 630, type: "image/png", alt: "彰化縣實價登錄查詢｜不動產買賣與預售屋｜免費查詢、免註冊" }]
  },
  twitter: {
    card: "summary_large_image",
    title: "彰化縣實價登錄查詢",
    description: "免費查詢彰化縣不動產買賣及預售屋成交資料。",
    images: ["https://good.m2.cc/images/social/real-price-og.png"]
  }
};
export default function RealPricePage() { return <><p style={{maxWidth:1100,margin:"20px auto 0",padding:"10px 16px",color:"#7c2d12",background:"#fff7ed",border:"1px solid #fdba74",borderRadius:8}}>彰化縣實價登錄試行查詢：目前僅提供已匯入的成交資料，歷史資料仍持續補齊。查無紀錄不代表沒有交易。</p><aside aria-label="實價登錄比較教學" style={{maxWidth:1100,margin:"12px auto 0",padding:"12px 16px"}}>
  <p><strong>同一條路，為什麼每坪可以差好幾萬？</strong> 先比同類型、屋齡和成交時間相近的案例，再看車位是否拆價、是否有增建，以及交易備註。找不到足夠相近的成交案例，就先保留判斷。</p>
  <a href="/knowledge/real-price-registration-comparison-guide" style={{color:"#1d4ed8",textDecoration:"underline"}}>看完整實價登錄比較教學</a>
</aside><RealPriceSearch />
<section aria-labelledby="real-price-find-property" className="mx-auto mb-10 w-[calc(100%-2rem)] max-w-[1068px] rounded-xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
  <h2 id="real-price-find-property" className="text-lg font-semibold text-slate-900">查完行情，想看看目前有哪些在售物件？</h2>
  <p className="mt-2 text-sm leading-relaxed text-slate-700">用找房小助手整理地區、預算和需求，再看目前公開在售的物件。</p>
  <a href="/guide?intent=buy#real-price" className="mt-4 inline-flex min-h-11 max-w-full items-center rounded-lg bg-slate-800 px-4 py-2 font-semibold text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-800">阿勇阿美陪你找物件 <span aria-hidden="true" className="ml-1">→</span></a>
</section>
</>; }
