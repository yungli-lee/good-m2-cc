import type { getRealPriceAnalytics } from "@/lib/analytics-dashboard/real-price";

type Data = Awaited<ReturnType<typeof getRealPriceAnalytics>>;

export function RealPricePerformance({ data }: { data?: Data }) {
  const names = {
    all: "合計", facebook: "Facebook 來源", demo: "其中：實價示範連結",
    google: "Google 來源", direct: "直接進站", other: "其他來源"
  } as const;
  return <section className="card"><div className="card-body">
    <h2>實價登錄查詢</h2>
    {!data ? <p role="alert">目前無法載入實價查詢成效，請稍後重試或縮短日期範圍。</p> : <>
      <div className="table-wrap"><table className="admin-table">
        <thead><tr><th scope="col">來源</th><th scope="col">頁面瀏覽</th><th scope="col">瀏覽工作階段</th>
          <th scope="col">送出查詢</th><th scope="col">有結果</th><th scope="col">無結果</th><th scope="col">暫不可查／錯誤</th></tr></thead>
        <tbody>{(Object.keys(names) as Array<keyof typeof names>).map((key) => {
          const r = data[key];
          return <tr key={key}><th scope="row">{names[key]}</th><td>{r.pageViews}</td><td>{r.sessions}</td>
            <td>{r.searches}</td><td>{r.results}</td><td>{r.empty}</td><td>{r.failed}</td></tr>;
        })}</tbody>
      </table></div>
      <p className="muted">瀏覽工作階段不是人數。示範連結已包含在 Facebook 一列，也可能有測試或轉傳。頁面瀏覽包含既有資料；送出與結果只從新紀錄啟用後計算，重新翻頁不重算。離頁或取消可能沒有結果事件。不記路名、門牌、地段或其他搜尋條件。</p>
    </>}
  </div></section>;
}
