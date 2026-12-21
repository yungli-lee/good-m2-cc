import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { districtTowns, levelLabels, kindLabels, neighborLabels, type Rule } from "@/lib/school-districts";
export const runtime="edge";
export default async function Page({params,searchParams}:{params:Promise<{id:string}>,searchParams:Promise<{error?:string}>}){
 const {id}=await params;
 const current=await requireRole(["editor","admin","owner"]);
 const canEdit=current.profile.role!=="editor";
 const isNew=id==="new";
 if(isNew&&!canEdit)notFound();
 const db=await createSupabaseServerClient();
 let r:Rule|null=null;
 if(!isNew){
  if(!/^[0-9a-f-]{36}$/i.test(id))notFound();
  const {data,error}=await db.from("school_district_rules").select("*").eq("id",id).maybeSingle();
  if(error||!data)notFound();
  r=data as Rule;
 }
 const {error}=await searchParams;
 const history=!isNew&&canEdit?await db.from("school_district_rule_history").select("id,changed_at,changed_by,operation,before_data,after_data").eq("rule_id",id).order("changed_at",{ascending:false}).limit(30):null;
 return <main className="section"><div className="container"><div className="admin-page-header"><h1>{isNew?"新增":canEdit?"編輯":"檢視"}學區規則</h1><Link className="button ghost" href="/admin/school-districts">返回學區管理</Link></div>
 {error&&<div className="notice">{error==="invalid"?"資料格式或確認條件不符。共同學區至少兩校；複雜、混合及自由學區不得直接確認。":"儲存失敗或資料已被其他使用者修改，請重新確認。"}</div>}
 <form action="/api/admin/school-districts" method="post" className="card card-body">
 <input type="hidden" name="operation" value="save"/>
 <input type="hidden" name="id" value={r?.id||""}/><input type="hidden" name="updated_at" value={r?.updated_at||""}/>
 <fieldset disabled={!canEdit} style={{border:0,padding:0,display:"grid",gap:12}}>
 <label className="field">學制<select name="level" defaultValue={r?.level||"elementary"}>{Object.entries(levelLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label className="field">鄉鎮市<select name="town" defaultValue={r?.town||""}><option value="">全縣／無指定</option>{districtTowns.map(t=><option key={t}>{t}</option>)}</select></label>
 <label className="field">村里<input name="village" defaultValue={r?.village||""} placeholder="例如：埔崙里；全鄉可留空"/></label>
 <label className="field">學區類型<select name="rule_kind" defaultValue={r?.rule_kind||"basic"}>{Object.entries(kindLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label className="field">學校名稱（每行一校）<textarea name="school_names" required rows={4} defaultValue={r?.school_names.join("\n")||""}/></label>
 <label className="field">鄰別模式<select name="neighbor_mode" defaultValue={r?.neighbor_mode||"complex"}>{Object.entries(neighborLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label className="field">鄰別（以逗號分隔數字）<input name="neighbor_numbers" defaultValue={r?.neighbor_numbers.join(",")||""}/></label>
 <label className="field">地址條件／例外說明<textarea name="address_condition" rows={4} defaultValue={r?.address_condition||""}/></label>
 <label className="field">審核狀態<select name="review_status" defaultValue={r?.review_status||"pending"}><option value="pending">待確認</option><option value="confirmed">已確認</option></select></label>
 <label className="field">啟用狀態<select name="active" defaultValue={r?.active===false?"false":"true"}><option value="true">啟用</option><option value="false">停用</option></select></label>
 {canEdit&&<button className="button" type="submit">儲存規則</button>}
 </fieldset></form>
 {r?.source_text&&<section className="card card-body"><h2>官方來源（唯讀）</h2><p>{r.source_document}｜{r.source_date}｜第 {r.source_page} 頁</p><p><strong>本規則原始條款：</strong>{r.source_clause}</p><p style={{whiteSpace:"pre-wrap"}}>{r.source_text}</p></section>}
 {history&&<section className="card card-body"><h2>異動紀錄（最近30筆）</h2>{history.error&&<p>讀取失敗</p>}{history.data?.map(h=><details key={h.id}><summary>{new Date(h.changed_at).toLocaleString("zh-TW",{timeZone:"Asia/Taipei"})}｜{h.operation==="INSERT"?"建立":"修改"}｜{h.changed_by||"資料匯入"}</summary><p>修改前</p><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify(h.before_data,null,2)}</pre><p>修改後</p><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify(h.after_data,null,2)}</pre></details>)}</section>}
 </div></main>;
}
