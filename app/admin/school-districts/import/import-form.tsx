"use client";
import { useState } from "react";
type Preview = {source_key:string; level:string; town:string|null; village:string|null; school_names:string[]; source_clause:string};
export default function ImportForm(){
 const [rows,setRows]=useState<Preview[]>([]);
 const [error,setError]=useState("");
 const [confirmed,setConfirmed]=useState(false);
 return <form action="/api/admin/school-districts" method="post" encType="multipart/form-data" className="card card-body"><input type="hidden" name="operation" value="import"/><label className="field">學區 JSON 檔（最多 950 KB）<input type="file" name="file" accept=".json,application/json" required onChange={async e=>{
 setRows([]);setConfirmed(false);setError("");
 const f=e.target.files?.[0];if(!f)return;
 try{
 if(f.size>950000)throw Error();
 const data=JSON.parse(await f.text());
 if(!Array.isArray(data)||!data.length||data.length>2000||data.some(r=>!r||typeof r.source_key!=="string"||typeof r.source_clause!=="string"||!Array.isArray(r.school_names)||r.school_names.some((s:unknown)=>typeof s!=="string")))throw Error();
 setRows(data);
 }catch{setError("檔案格式不符或超過容量上限。");}
 }}/></label>
 {error&&<p className="notice">{error}</p>}
 {rows.length>0&&<><p>匯入預覽：共 {rows.length} 筆，國小 {rows.filter(r=>r.level==="elementary").length} 筆，國中 {rows.filter(r=>r.level==="junior").length} 筆。下方列出前 10 筆。</p><div className="table-wrap"><table><thead><tr><th>地區</th><th>學校</th><th>條款</th></tr></thead><tbody>{rows.slice(0,10).map((r,i)=><tr key={i}><td>{r.town||"全縣"} {r.village}</td><td>{r.school_names.join("、")}</td><td>{r.source_clause}</td></tr>)}</tbody></table></div><label><input type="checkbox" name="confirmed" value="yes" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> 確認匯入。重複來源編號將略過，新增資料為待確認。</label></>}
 <button className="button" disabled={!rows.length||!confirmed}>匯入資料</button></form>;
}
