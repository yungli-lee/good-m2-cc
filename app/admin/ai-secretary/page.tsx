import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getRequestContext } from "@/lib/supabase/env";
import { taipeiDay,validTrackingId } from "@/lib/case-tracking";
import type { TrackingCase } from "@/lib/case-tracking";
import { agendaItems,partitionAgenda,reportQueue,ownerReportDraft,reminderSlots,secretaryDefaults } from "@/lib/ai-secretary";
import type { AgendaItem,SecretaryTask } from "@/lib/ai-secretary";
import ReportDraft from "./report-draft";
import { categories } from "@/lib/secretary-personal";
export const runtime="edge";
export const dynamic="force-dynamic";
const dateTime=(s:string)=>new Intl.DateTimeFormat("zh-TW",{timeZone:"Asia/Taipei",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(s));
const stateLabel:Record<string,string>={overdue:"已逾期",today:"今天應回報",missing:"尚無回報紀錄"};
const showingLabels:Record<string,string>={pending_confirmation:"等待確認",requested:"客戶提出",confirmed:"雙方已確認"};
export default async function SecretaryPage({searchParams}:{searchParams:Promise<{property?:string}>}){
 const current=await requireRole(["editor","admin","owner"]);const db=await createSupabaseServerClient();const query=await searchParams;const cases:TrackingCase[]=[];const tasks:SecretaryTask[]=[];let failed=false;
 for(let start=0;;start+=250){const r=await db.from("properties").select("id,title,listing_no,district,status").is("deleted_at",null).order("id").range(start,start+249);if(r.error){failed=true;break;}const rows=r.data||[];cases.push(...rows.map(x=>({id:x.id,label:x.title,detail:[x.listing_no,x.district].filter(Boolean).join(" · "),status:x.status,kind:"property" as const})));if(rows.length<250)break;}
 for(let start=0;!failed;start+=250){const r=await db.from("people").select("id,display_name,status").is("deleted_at",null).order("id").range(start,start+249);if(r.error){failed=true;break;}const rows=r.data||[];cases.push(...rows.map(x=>({id:x.id,label:x.display_name,detail:"",status:x.status,kind:"person" as const})));if(rows.length<250)break;}
 for(let start=0;!failed;start+=250){const r=await db.from("sales_follow_up_tasks").select("id,title,task_type,status,due_at,completed_at,notes,property_id,person_id,showing_at,showing_status,assigned_to,priority").order("id").range(start,start+249);if(r.error){failed=true;break;}const rows=(r.data||[]) as SecretaryTask[];tasks.push(...rows);if(rows.length<250)break;}
 const today=taipeiDay(new Date());
 const [personalPrefs,personalToday,personalPending]=await Promise.all([db.from("secretary_personal_preferences").select("briefing_time,morning_time,morning_enabled,morning_label").eq("user_id",current.user.id).maybeSingle(),db.from("secretary_personal_activities").select("id,category,start_time,status,duration_minutes").eq("user_id",current.user.id).eq("activity_date",today).order("start_time").limit(100),db.from("secretary_personal_activities").select("id,activity_date,category,start_time,notes,status").eq("user_id",current.user.id).eq("status","planned").order("activity_date").order("start_time").limit(100)]);
 const preference=personalPrefs.data;
 const schedule=partitionAgenda(agendaItems(tasks,current.user.id),today);const queue=reportQueue(cases,tasks,today);const seller=queue.filter(x=>x.c.kind==="property"),buyer=queue.filter(x=>x.c.kind==="person");
 const property=validTrackingId(query.property||"")?cases.find(x=>x.id===query.property&&x.kind==="property"):undefined;
 const draft=property?ownerReportDraft(property,tasks,today):null;
 const env=getRequestContext()?.env as Record<string,string|undefined>|undefined;
 const lineSwitch=(env?.SALES_LINE_REMINDERS_ENABLED||process.env.SALES_LINE_REMINDERS_ENABLED||"").trim()==="true";
 function agendaList(items:AgendaItem[]){return items.length?<div>{items.map(x=><article key={x.id} style={{borderTop:"1px solid #ddd",padding:"12px 0"}}><strong>{dateTime(x.at)} · {x.title}</strong><p className="muted">{x.kind==="showing"?"帶看｜"+(showingLabels[x.status]||"待確認"):"跟進待辦"}</p>{x.kind==="showing"&&x.status==="confirmed"?<p className="muted">預計提前通知時點（尚未啟用雙提醒）：{reminderSlots(x.at).map(dateTime).join("、")}</p>:null}<Link href="/admin/sales-tasks">檢視／修改任務</Link>{x.propertyId?<span>　<Link href={"/admin/case-tracking?kind=property&id="+x.propertyId}>物件回報</Link></span>:null}{x.personId?<span>　<Link href={"/admin/case-tracking?kind=person&id="+x.personId}>客戶追蹤</Link></span>:null}</article>)}</div>:<p className="muted">目前沒有此區間的已登錄待辦。</p>;}
 return <main className="section"><div className="container">
 <div className="actions" style={{justifyContent:"space-between",marginBottom:16}}><div><h1 style={{margin:0}}>小羊｜24 小時個人 AI 秘書</h1><p className="muted">{today} · 台北時間 · {current.profile.display_name||"我的工作台"}</p></div><div className="actions"><Link className="button" href="/admin/ai-secretary/app">開啟小羊 App</Link><Link className="button" href="/admin/ai-secretary/inbox">隨手記・統一入口</Link><Link className="button secondary" href="/admin/case-tracking/quick-entry">口述工作／案件紀錄</Link><Link className="button secondary" href="/admin/ai-secretary/personal">個人行程／生活紀錄</Link></div></div>
 <section className="card" style={{marginBottom:16}}><div className="card-body"><h2>今日個人活動</h2>{personalPrefs.error||personalToday.error?<p className="muted">個人活動資料暫未可用，請到個人紀錄頁確認部署狀態。</p>:<>{preference?.morning_enabled?<p>{preference.morning_time.slice(0,5)} · {preference.morning_label}（每日計畫，非完成紀錄）</p>:<p className="muted">可設定晨間運動或其他日常習慣。</p>}{personalToday.data?.map(row=><p key={row.id}>{row.start_time?.slice(0,5)||"未填時間"} · {categories[row.category as keyof typeof categories]||row.category} · {row.status==="completed"?"已完成":row.status==="planned"?"預計":"取消"} {row.duration_minutes?row.duration_minutes+" 分鐘":""}</p>)}</>}<Link className="button ghost" href="/admin/ai-secretary/personal">管理／口述生活紀錄</Link></div></section>
 <section className="card" style={{marginBottom:16}}><div className="card-body"><h2>個人／工作待辦</h2>{personalPending.error?<p className="muted">待辦資料暫無法讀取。</p>:personalPending.data?.length?personalPending.data.map(row=><article key={row.id} style={{borderTop:"1px solid #ddd",padding:"10px 0"}}><strong>{row.activity_date} {row.start_time?.slice(0,5)||"未設定時間"} · {categories[row.category as keyof typeof categories]||row.category}</strong><p className="muted">{row.activity_date<today?"已逾期":row.activity_date===today?"今日":"後續"}（尚未完成）</p>{row.notes?<p style={{whiteSpace:"pre-wrap"}}>{row.notes}</p>:null}</article>):<p className="muted">尚無私人或獨立工作待辦。</p>}<Link className="button ghost" href="/admin/ai-secretary/personal">管理待辦</Link></div></section>
 {failed?<p role="alert" className="notice">工作資料讀取失敗，暫不顯示不完整的簡報。</p>:<>
 <div className="people-summary-grid" style={{marginBottom:16}}>
 {[["今日行程與待辦",schedule.today.length,"#today"],["逾期待辦／未結案行程",schedule.overdue.length,"#overdue"],["屋主／地主應回報",seller.length,"#seller"],["買方／客戶應追蹤",buyer.length,"#buyer"]].map(([label,n,href])=><Link href={String(href)} key={String(href)} className="card"><div className="card-body"><p className="muted">{label}</p><strong style={{fontSize:"1.8rem"}}>{n}</strong></div></Link>)}
 </div>
 <div className="card" style={{marginBottom:16}} id="today"><div className="card-body"><h2>今日行動</h2>{agendaList(schedule.today)}<Link className="button ghost" href="/admin/sales-tasks">安排帶看／跟進待辦</Link></div></div>
 <div className="people-summary-grid" style={{marginBottom:16}}><section className="card" id="overdue"><div className="card-body"><h2>需要補處理</h2>{agendaList(schedule.overdue)}</div></section><section className="card"><div className="card-body"><h2>明日行程</h2>{agendaList(schedule.tomorrow)}</div></section></div>
 <section className="card" style={{marginBottom:16}}><div className="card-body"><h2>後續行程</h2>{agendaList(schedule.upcoming)}</div></section>
 <section className="card" id="seller" style={{marginBottom:16}}><div className="card-body"><h2>屋主／地主回報清單</h2><p className="muted">所有在售物件（含土地）依逾期、今日到期、尚未建立結構化回報紀錄排序。不是推定屋主從未被聯繫。</p>
 {seller.length?seller.map(x=><div key={x.c.id} style={{borderTop:"1px solid #ddd",padding:"12px 0"}}><strong>{x.c.label}</strong><p className="muted">{stateLabel[x.state]} · 上次：{x.latest?.completed_at?taipeiDay(x.latest.completed_at):"無紀錄"} · 下次：{x.next||"未計算"}</p><div className="actions"><Link className="button" href={"/admin/ai-secretary?property="+x.c.id+"#report"}>準備回報</Link><Link className="button ghost" href={"/admin/case-tracking/quick-entry?kind=property&id="+x.c.id}>口述回報結果</Link></div></div>):<p className="muted">目前無符合回報提醒的在售案件。</p>}
 </div></section>
 <section className="card" id="report" style={{marginBottom:16}}><div className="card-body"><h2>準備屋主／地主回報</h2>
 <form action="/admin/ai-secretary#report" className="actions"><label className="field">選擇案件<select className="select" name="property" defaultValue={property?.id||""} required><option value="">選擇物件／土地</option>{cases.filter(c=>c.kind==="property").map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label><button className="button" type="submit">整理回報資料</button></form>
 {draft&&property?<><p className="muted">統計區間：{draft.start} 至 {today}。僅計算既有完成紀錄，不將缺少資料當成零成交或零曝光。</p><p>完成帶看紀錄：{draft.showing} 筆　聯繫／媒合紀錄：{draft.follow} 筆　屋主回報紀錄：{draft.owner} 筆</p><ReportDraft key={property.id+today} initial={draft.text}/><Link className="button ghost" href={"/admin/case-tracking?kind=property&id="+property.id}>查閱案件歷史</Link></>:null}
 </div></section>
 <section className="card" id="buyer" style={{marginBottom:16}}><div className="card-body"><h2>買方／客戶追蹤清單</h2>{buyer.length?buyer.map(x=><p key={x.c.id}><Link href={"/admin/case-tracking?kind=person&id="+x.c.id}>{x.c.label}</Link>　{stateLabel[x.state]}</p>):<p className="muted">目前無符合追蹤提醒的進行中客戶。</p>}</div></section>
 </>}
 <section className="card"><div className="card-body"><h2>提醒規則</h2><p>每日 {preference?.briefing_time.slice(0,5)||secretaryDefaults.briefingTime}：工作簡報、回報清單及明日行程。</p><p>已確認行程：前一天 {secretaryDefaults.briefingTime} 與行程前 {secretaryDefaults.leadMinutes} 分鐘。</p><p className="muted">規則已確定，但每日簡報、雙時點提醒及個人行程尚需通知排程與資料表實機驗證；本頁不發送 LINE。既有銷售任務到期 LINE 開關：{lineSwitch?"設定為開啟（不代表已驗證送達）":"未讀到開啟設定"}。銷售行程在本頁；個人活動可在「個人行程／生活紀錄」管理，不與客戶資料混用。</p><Link href="/admin/sales-tasks">既有 LINE 提醒測試／任務管理</Link></div></section>
 </div></main>;
}
