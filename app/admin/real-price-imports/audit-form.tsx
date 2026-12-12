"use client";

import { useActionState } from "react";
import { auditOfficialBatch, type BatchState } from "./actions";
const initialState: BatchState = {};
const labels = { sale: "買賣", presale: "預售屋" };

export default function AuditForm() {
  const [state, action, isPending] = useActionState(auditOfficialBatch, initialState);
  return <>
    <form action={action}>
      <div style={{ display: "grid", gap: 10, marginBottom: 12 }}>
        <label>買賣（n_lvr_land_a.csv） <input type="file" name="sale" accept=".csv,text/csv" /></label>
        <label>預售屋（n_lvr_land_b.csv） <input type="file" name="presale" accept=".csv,text/csv" /></label>
      </div>
      <button className="btn btn-primary" disabled={isPending}>{isPending ? "逐筆對帳中…" : "檢查正式庫缺漏（不匯入）"}</button>
    </form>
    <div aria-live="polite">
      {state.error && <p role="alert">{state.error}</p>}
      {state.results?.map((result) => <section key={result.dataset}>
        <h3>{labels[result.dataset]}｜{result.fileName}</h3>
        <p>官方檔 {result.official} 筆｜正式庫已有編號 {result.present} 筆｜查無編號 {result.missing} 筆</p>
        {result.missing > 0
          ? <details><summary>查無的交易編號</summary><textarea aria-label="待補交易編號" readOnly value={result.missingKeys.join("\n")} rows={8} style={{ width: "100%" }} /></details>
          : <p>此檔的編號均已找到；欄位更正、明細、前台可查與其他期別仍須另外驗證。</p>}
      </section>)}
    </div>
  </>;
}
