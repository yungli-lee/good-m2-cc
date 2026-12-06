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
export default function RealPricePage() { return <><p style={{maxWidth:1100,margin:"20px auto 0",padding:"10px 16px",color:"#7c2d12",background:"#fff7ed",border:"1px solid #fdba74",borderRadius:8}}>彰化縣實價登錄試行查詢：目前僅提供已匯入的成交資料，歷史資料仍持續補齊。查無紀錄不代表沒有交易。</p><RealPriceSearch /></>; }
