import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { reportTypes,trackingSummary,matchesCase,taipeiDay,validTrackingId } from "@/lib/case-tracking";
import type { TrackingCase,TrackingTask,TrackingKind } from "@/lib/case-tracking";
import { recordCaseReport } from "./actions";
export const runtime="edge";
export const dynamic="force-dynamic";
type Props={searchParams:Promise<{kind?:string;q?:string;filter?:string;id?:string;saved?:string;error?:string;page?:string}>};
const labels:Record<string,string>={missing:"尚無回報",overdue:"已逾期",today:"今日應回報",current:"未到期",inactive:"非進行中"};
const caseStatus:Record<string,string>={published:"在售",draft:"草稿／開發",archived:"下架／封存",expired:"委託到期",active:"進行中",inactive:"暫停"};
const time=(s:string)=>new Intl.DateTimeFormat("zh-TW",{timeZone:"Asia/Taipei",dateStyle:"short",timeStyle:"short",hourCycle:"h23"}).format(new Date(s));
export default async function CaseTrackingPage({searchParams}:Props){
 await requireRole(["editor","admin","owner"]);
 const query=await searchParams;
 const kind:TrackingKind=query.kind==="person"?"person":"property";
 const q=(query.q||"").trim().slice(0,120);
 const filter=Object.hasOwn(labels,query.filter||"")?query.filter!:"all";
 const db=await createSupabaseServerClient();
 const cases:TrackingCase[]=[];const tasks:TrackingTask[]=[];let failed=false;
 // Explicit pagination avoids silently dropping cases or history at the API row cap.
 for(let start=0;;start+=250){
 const result=kind==="property"
 ? await db.from("properties").select("id,title,listing_no,district,status").is("deleted_at",null).order("id").range(start,start+249)
 : await db.from("people").select("id,display_name,status").is("deleted_at",null).order("id").range(start,start+249);
 if(result.error){failed=true;break;}
 const rows=result.data||[];
 for(const r of rows){
 if("title" in r)cases.push({id:r.id,label:r.title,detail:[r.listing_no,r.district].filter(Boolean).join(" · "),status:r.status,kind});
 else cases.push({id:r.id,label:r.display_name,detail:"",status:r.status,kind});
 }
 if(rows.length<250)break;
 }
 for(let start=0;!failed;start+=250){
 const result=await db.from("sales_follow_up_tasks").select("id,title,task_type,status,due_at,completed_at,notes,property_id,person_id").not(kind==="property"?"property_id":"person_id","is",null).order("id").range(start,start+249);
 if(result.error){failed=true;break;}
 const rows=(result.data||[]) as TrackingTask[]; tasks.push(...rows);if(rows.length<250)break;
 }
 const today=taipeiDay(new Date());
 const all=cases.map(c=>({c,...trackingSummary(c,tasks,today)}));
 const rank:Record<string,number>={overdue:0,today:1,missing:2,current:3,inactive:4};
 const filtered=all.filter(x=>matchesCase(x.c,q)&&(filter==="all"||x.state===filter)).sort((a,b)=>rank[a.state]-rank[b.state]||a.c.label.localeCompare(b.c.label,"zh-TW"));
 const page=Math.min(Math.max(1,Math.floor(Number(query.page)||1)),Math.max(1,Math.ceil(filtered.length/25)));
 const href=(patch:Record<string,string>)=>"/admin/case-tracking?"+new URLSearchParams({kind,q,filter,...patch}).toString();
 const selected=validTrackingId(query.id||"")?all.find(x=>x.c.id===query.id):undefined;
 return <main className="section"><div className="container">
 <div className="actions" style={{justifyContent:"space-between"}}><h1>案件追蹤與回報</h1><Link className="button" href="/admin/case-tracking/quick-entry">AI 口述快速登錄</Link><Link className="button ghost" href="/admin/sales-tasks">跟進待辦／安排時間</Link></div>
 <div className="actions"><Link className={kind==="property"?"button":"button ghost"} href="/admin/case-tracking?kind=property">物件／賣方</Link><Link className={kind==="person"?"button":"button ghost"} href="/admin/case-tracking?kind=person">客戶／買方</Link></div>
 <p className="muted">在售物件與進行中客戶以每 7 天追蹤為原則。未回報不代表未曾聯繫；舊歷程仍保留於原案件。編輯者依既有任務權限查看自己的紀錄。</p>
 {query.saved?<p className="notice" role="status">已新增回報紀錄。</p>:null}
 {query.error?<p className="notice" role="alert">儲存未完成，請檢查案件、欄位及操作權限。</p>:null}
 {failed?<p className="notice" role="alert">案件或跟進資料讀取失敗，暫停統計及新增，避免將不完整資料誤認成未回報。</p>:<>
 <div className="people-summary-grid" style={{margin:"16px 0"}}>
 {["overdue","today","missing","current","inactive"].map(s=><Link key={s} className="card" href={href({filter:s})}><div className="card-body"><p className="muted">{labels[s]}</p><strong style={{fontSize:"1.7rem"}}>{all.filter(x=>x.state===s).length}</strong></div></Link>)}
 </div>
 {selected?<section className="card" style={{marginBottom:18}}><div className="card-body">
 <div className="actions" style={{justifyContent:"space-between"}}><h2 style={{margin:0}}>{selected.c.label}</h2><Link className="button" href={`/admin/case-tracking/quick-entry?kind=${kind}&id=${selected.c.id}`}>口述此案件</Link><Link className="button ghost" href={kind==="property"?"/admin/properties/"+selected.c.id+"/edit":"/admin/people/"+selected.c.id}>原案件資料／舊歷程</Link></div>
 <p className="muted">最近有效回報：{selected.latest?.completed_at?time(selected.latest.completed_at):"尚無結構化紀錄"}　下次回報：{selected.next||"未設定"}</p>
 <form action={recordCaseReport} className="form-grid">
 <input type="hidden" name="kind" value={kind}/><input type="hidden" name="id" value={selected.c.id}/>
 <label className="field">紀錄類型<select name="type" className="select">{Object.entries(reportTypes[kind]).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 <label className="field">回報／聯繫內容<textarea className="input" name="notes" rows={3} required maxLength={2000} placeholder="客戶反應、實際進度、下一步…"/></label>
 <div className="actions"><button className="button" type="submit">儲存紀錄</button></div>
 </form>
 <h3>待辦</h3>{selected.open.length?selected.open.map(t=><p key={t.id}>{time(t.due_at)} · {t.title}</p>):<p className="muted">尚無待辦；可到跟進任務安排。</p>}
 <h3>歷次完成紀錄</h3>{selected.completed.length?selected.completed.map(t=><article key={t.id} style={{borderTop:"1px solid #ddd",padding:"12px 0"}}><strong>{t.title}</strong><p className="muted">{time(t.completed_at!)}</p><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{t.notes||"未填寫內容"}</p></article>):<p className="muted">尚無完成的跟進紀錄。</p>}
 </div></section>:null}
 <form className="actions" method="get"><input type="hidden" name="kind" value={kind}/><label className="field">搜尋案件<input className="input" name="q" defaultValue={q} placeholder="案名、委託編號、地區或客戶名稱"/></label><label className="field">追蹤狀態<select className="select" name="filter" defaultValue={filter}><option value="all">全部</option>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><button className="button" type="submit">查詢</button></form>
 <div className="card"><div className="card-body"><p>共 {filtered.length} 件 · 第 {page} 頁</p><div className="table-wrap"><table><thead><tr><th>案件</th><th>追蹤狀態</th><th>最近回報</th><th>下次回報</th><th>待辦</th><th>操作</th></tr></thead><tbody>
 {filtered.slice((page-1)*25,page*25).map(x=><tr key={x.c.id}><td><strong>{x.c.label}</strong><p className="muted">{x.c.detail} {caseStatus[x.c.status]||x.c.status}</p></td><td>{labels[x.state]}</td><td>{x.latest?.completed_at?taipeiDay(x.latest.completed_at):"—"}</td><td>{x.next||"—"}</td><td>{x.open.length?time(x.open[0].due_at):"—"}</td><td><Link className="button" href={href({id:x.c.id,page:String(page)})}>新增／查閱</Link></td></tr>)}
 {!filtered.length?<tr><td colSpan={6}>無符合案件。</td></tr>:null}
 </tbody></table></div><div className="actions">{page>1?<Link className="button ghost" href={href({page:String(page-1)})}>上一頁</Link>:null}{page*25<filtered.length?<Link className="button ghost" href={href({page:String(page+1)})}>下一頁</Link>:null}</div></div></div>
 </>}
 </div></main>;
}
