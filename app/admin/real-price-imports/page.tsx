import { requireRole } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import AuditForm from "./audit-form";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const dateTime = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei", dateStyle: "medium", timeStyle: "short"
});
function time(value?: string | null) {
  return value && !Number.isNaN(Date.parse(value)) ? dateTime.format(new Date(value)) : "無可讀紀錄";
}

const work = "https://github.com/yungli-lee/good-m2-cc/actions/workflows/";

export default async function RealPriceImportsPage() {
  await requireRole(["admin", "owner"]);
  if (getSupabaseEnv().url !== "https://rlbuadkmylulieoryzal.supabase.co") {
    return <main className="section"><div className="container"><h1>實價資料管理</h1><p>此環境不是正式資料庫，正式對帳與批次紀錄不在此顯示。</p></div></main>;
  }
  async function load() {
    const db = createSupabaseAdminClient();
    const lastInsert = (dataset: "sale" | "presale") => db.from("moi_real_price_transactions")
      .select("created_at").eq("county", "彰化縣").eq("dataset_type", dataset).order("created_at", { ascending: false }).limit(1).maybeSingle();
    return Promise.all([
      db.from("moi_production_transfer_batches").select("batch_key,expected_transactions,expected_details,completed_at").order("completed_at", { ascending: false }).limit(30),
      lastInsert("sale"), lastInsert("presale")
    ]);
  }
  const summary = await load().catch(() => null);
  const [ledger, sale, presale] = summary ?? [null, null, null];
  return <main className="section"><div className="container">
    <h1>實價資料管理</h1>
    <p>正式庫｜彰化縣買賣與預售屋。本頁只讀，不能從這裡啟動、刪除或覆蓋正式匯入。</p>
    <section className="card"><div className="card-body">
      <h2>本期官方檔案對帳</h2>
      <p>從 <a href="https://plvr.land.moi.gov.tw/DownloadOpenData">內政部開放資料</a> 下載指定期別的 ZIP，解壓後選取彰化 CSV。先核對官方公告期別：買賣看登記窗口，預售屋看交易窗口。</p>
      <p>這裡逐筆核對交易編號，不會保留上傳檔，也不會修改資料。編號齊全不等於明細、欄位、歷年期別或前台顯示都已驗收。</p>
      <AuditForm />
    </div></section>
    <section className="card"><div className="card-body">
      <h2>正式庫歷史追加紀錄</h2>
      <p>只顯示現有歷史移轉批次，不等於每月 1／11／21 的官方當期匯入紀錄。</p>
      <ul>
        <li>買賣最近新增：{!sale || sale.error ? "讀取失敗" : time(sale.data?.created_at)}</li>
        <li>預售屋最近新增：{!presale || presale.error ? "讀取失敗" : time(presale.data?.created_at)}</li>
      </ul>
      {!ledger || ledger.error ? <p role="alert">歷史追加紀錄讀取失敗，不能視為零筆。</p> : !ledger.data?.length ? <p>現有帳本沒有可顯示的歷史追加批次。</p> :
        <div className="table-wrap"><table className="admin-table">
          <thead><tr><th scope="col">批次</th><th scope="col">完成時間（台灣）</th><th scope="col">預期主檔</th><th scope="col">預期明細</th></tr></thead>
          <tbody>{ledger.data.map((batch) => <tr key={batch.batch_key}>
            <td>{batch.batch_key}</td><td>{time(batch.completed_at)}</td><td>{batch.expected_transactions}</td><td>{batch.expected_details}</td>
          </tr>)}</tbody>
        </table></div>}
      <p><a href={work + "moi-current-changhua-update.yml"}>官方當期下載／測試站紀錄</a> · <a href={work + "moi-production-paced-resume.yml"}>正式歷史續傳紀錄</a></p>
    </div></section>
    <section className="card"><div className="card-body">
      <h2>對帳發現缺漏時</h2>
      <ol>
        <li>留存官方原檔與發布期別；分別核對買賣、預售屋、交易主檔和各類明細。</li>
        <li>先在測試環境試跑，分出未收錄、已存在、內容不同及異常列。只核准缺漏追加；同編號內容不符不自動覆蓋。</li>
        <li>核准後才由受控例行匯入補進正式庫；保留每次嘗試與結果。重跑不能產生重複交易。</li>
        <li>再對帳，並用正式公開入口抽查買賣和預售屋；差額或前台有異常先不標示該期已更新。</li>
      </ol>
    </div></section>
  </div></main>;
}
