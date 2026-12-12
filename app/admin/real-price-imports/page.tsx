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

const productionWorkflow = "moi-current-changhua-production.yml";
const actions = "https://github.com/yungli-lee/good-m2-cc/actions";
const actionsApi = "https://api.github.com/repos/yungli-lee/good-m2-cc/actions/workflows/";
const taipeiDay = new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Taipei",year:"numeric",month:"2-digit",day:"2-digit"});
const statusText: Record<string,string> = {
  verified:"前台驗收通過", db_verified:"正式庫已寫入，前台待驗收",
  review:"發現差異，待人工確認", failed:"執行失敗"
};
const stepText: Record<string,string> = {
  source:"下載與核驗官檔", connection:"正式庫連線", dry_run:"寫入前對帳",
  append:"追加成交與明細", readback:"正式讀回對帳", public:"公開查詢抽查"
};
const reasonText: Record<string,string> = {
  production_secret_missing:"缺少正式站連線憑證",
  official_file_not_requested_period:"官檔期別不符，未寫入",
  official_same_key_conflict_no_write:"官方同編號內容有差異，未覆蓋",
  unresolved_official_parse_issues:"有未解決的官檔格式問題",
  missing_official_detail_files:"官檔缺少明細檔",
  database_readback_not_complete:"入庫後對帳尚未通過",
  public_sample_did_not_reconcile:"前台抽查找不到對應明細",
  network_or_invalid_response:"連線或回應格式異常",
  http_401:"正式連線未通過授權",
  http_403:"正式連線權限不足",
  http_404:"服務或資料尚未可用",
  http_429:"服務暫時限制請求",
};
type ActionRun = { id:number; run_attempt:number; status:string; conclusion:string|null; created_at:string };
function integer(value: unknown) {
  return typeof value==="number" && Number.isSafeInteger(value) && value>=0 ? value : null;
}
function record(value: unknown): Record<string,unknown> {
  return value && typeof value==="object" && !Array.isArray(value) ? value as Record<string,unknown> : {};
}
function label(map:Record<string,string>, value:unknown, fallback:string) {
  return typeof value==="string" && Object.hasOwn(map,value) ? map[value] : fallback;
}
function counts(summary:unknown) {
  const row=record(summary);
  const batch=record(row.append ?? row.dry_run ?? row);
  const sale=integer(batch.sale_expected), presale=integer(batch.presale_expected);
  const ns=integer(batch.sale_added), np=integer(batch.presale_added);
  return sale===null || presale===null ? "尚無筆數" : ns===null || np===null
    ? `買賣 ${sale}／預售 ${presale}`
    : `來源 買賣 ${sale}／預售 ${presale}；新增 ${ns}／${np}`;
}
function actionState(run:ActionRun) {
  if (run.status==="queued" || run.status==="pending") return "排隊中";
  if (run.status==="in_progress") return "執行中";
  if (run.conclusion==="success") return "工作結束；正式結果見批次紀錄";
  if (run.conclusion==="cancelled") return "已取消";
  if (run.status==="completed") return "工作未成功；請查看報告";
  return "狀態待確認";
}
async function loadActions():Promise<ActionRun[]|null> {
  try {
    const res=await fetch(actionsApi+productionWorkflow+"/runs?branch=main&per_page=12",{
      headers:{"Accept":"application/vnd.github+json","User-Agent":"good-m2-admin-real-price"},
      signal:AbortSignal.timeout(3800),next:{revalidate:120}
    });
    if (res.status===404) return [];
    if (!res.ok) return null;
    const j=await res.json() as {workflow_runs?:ActionRun[]};
    if (!Array.isArray(j.workflow_runs)) return null;
    return j.workflow_runs.filter(r=>Number.isSafeInteger(r.id)&&r.id>0);
  } catch { return null; }
}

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
      lastInsert("sale"), lastInsert("presale"),
      db.from("moi_production_release_attempts").select("id,period,archive_sha256,job_id,status,summary,created_at")
        .order("created_at",{ascending:false}).order("id",{ascending:false}).limit(50)
    ]);
  }
  const [summary, workflowRuns] = await Promise.all([load().catch(() => null),loadActions()]);
  const [ledger, sale, presale, release] = summary ?? [null, null, null, null];
  const newestVerified=release?.data?.find(row=>row.status==="verified");
  const lastRun=workflowRuns?.[0];
  const today=taipeiDay.format(new Date());
  return <main className="section"><div className="container">
    <h1>實價資料管理</h1>
    <p>正式庫｜彰化縣買賣與預售屋。本頁只讀，不能從這裡啟動、刪除或覆蓋正式匯入。</p>
    <section className="card"><div className="card-body">
      <h2>正式站當期匯入監控</h2>
      <p>排程：台灣時間每月 1、11、21 日 13:20；18:20 再檢查一次。只有「前台驗收通過」才算該期更新完成。</p>
      <ul>
        <li>最近前台驗收：{release?.error || !release ? "讀取失敗" : newestVerified ? `${newestVerified.period}（${time(newestVerified.created_at)}）` : "尚無例行驗收紀錄"}</li>
        <li>最近正式工作：{workflowRuns===null ? "暫時讀不到工作狀態" : lastRun ? <a href={actions+"/runs/"+lastRun.id}>{actionState(lastRun)}（{time(lastRun.created_at)}）</a> : "尚無正式排程執行紀錄"}</li>
      </ul>
      {!release || release.error ? <p role="alert">正式批次紀錄讀取失敗，不能視為零筆或成功。</p> : !release.data?.length ? <p>目前沒有當期匯入紀錄。人工補件請看下方的追加紀錄。</p> :
      <div className="table-wrap" style={{overflowX:"auto"}}><table className="admin-table">
        <thead><tr><th scope="col">官方期別</th><th scope="col">時間（台灣）</th><th scope="col">狀態</th><th scope="col">筆數</th><th scope="col">步驟／原因</th><th scope="col">報告</th></tr></thead>
        <tbody>{release.data.map(row=>{
          const s=record(row.summary);
          const id=typeof row.job_id==="string" && /^[0-9]{1,20}:[0-9]{1,8}$/.test(row.job_id) ? row.job_id.split(":")[0] : null;
          return <tr key={row.id}>
            <td>{row.period}</td><td>{time(row.created_at)}</td><td><strong>{label(statusText,row.status,"狀態待確認")}</strong></td>
            <td>{counts(row.summary)}</td>
            <td>{row.status==="failed" ? `${label(stepText,s.stage,"未記錄步驟")}：${label(reasonText,s.reason,"請查看工作報告")}` : row.status==="review" ? "原資料已保留，請按期別逐筆對帳" : "—"}</td>
            <td>{id && id!=="0" ? <a href={actions+"/runs/"+id}>工作報告</a> : "—"}{row.archive_sha256 ? <span>　檔案 {row.archive_sha256.slice(0,12)}</span> : null}</td>
          </tr>;
        })}</tbody>
      </table></div>}
      <p><a href={work+productionWorkflow}>查看正式排程與所有執行報告</a>。若排程未成功連線，可能只有工作紀錄，正式庫不會有批次紀錄。檢查日期：{today}。</p>
    </div></section>
    <section className="card"><div className="card-body">
      <h2>本期官方檔案對帳</h2>
      <p>從 <a href="https://plvr.land.moi.gov.tw/DownloadOpenData">內政部開放資料</a> 下載指定期別的 ZIP，解壓後選取彰化 CSV。先核對官方公告期別：買賣看登記窗口，預售屋看交易窗口。</p>
      <p>這裡逐筆核對交易編號，不會保留上傳檔，也不會修改資料。編號齊全不等於明細、欄位、歷年期別或前台顯示都已驗收。</p>
      <AuditForm />
    </div></section>
    <section className="card"><div className="card-body">
      <h2>正式庫人工補件與歷史追加紀錄</h2>
      <p>顯示人工補件及歷史移轉批次，不等於每月 1／11／21 的官方當期匯入紀錄。</p>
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
      <p><a href={work + "moi-current-changhua-update.yml"}>測試站手動匯入紀錄</a> · <a href={work + "moi-production-paced-resume.yml"}>正式歷史續傳紀錄</a></p>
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
