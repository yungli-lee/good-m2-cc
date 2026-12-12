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
</aside><RealPriceSearch>
  <section aria-labelledby="real-price-find-property" style={{marginTop:24,padding:16,border:"1px solid #d7b97d",borderRadius:14,background:"#fffbf0",color:"#17233f"}}>
    <div style={{display:"flex",alignItems:"flex-start",gap:12}}>
      <span aria-hidden="true" style={{display:"grid",placeItems:"center",flex:"0 0 48px",height:48,borderRadius:12,background:"#f4e4bd",color:"#614314"}}>
        <svg aria-hidden="true" focusable="false" width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m2.5 10 8.5-7 8.5 7M5 8v11h7m-3 0v-5h3"/><circle cx="16.5" cy="15" r="3.3"/><path d="m19 17.5 3.1 3.1"/></svg>
      </span>
      <div style={{minWidth:0}}>
        <h2 id="real-price-find-property" style={{margin:0,fontSize:"1.2rem",lineHeight:1.35,fontWeight:750}}>阿勇阿美陪你找物件</h2>
        <p style={{margin:"5px 0 0",fontSize:"0.95rem",lineHeight:1.55,color:"#46526a"}}>查完成交行情，再看看目前有哪些在售物件。</p>
      </div>
    </div>
    <a href="/guide?intent=buy#real-price" style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginTop:14,padding:"11px 15px",width:"100%",maxWidth:360,minHeight:46,boxSizing:"border-box",borderRadius:9,background:"#17233f",color:"#fff",textDecoration:"none",fontWeight:700}}>
      開啟找房小助手 <span aria-hidden="true">→</span>
    </a>
  </section>
</RealPriceSearch></>; }
