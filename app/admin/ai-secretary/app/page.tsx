import Link from "next/link";
import {requireRole} from "@/lib/auth";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {briefingDate} from "@/lib/secretary-commands";
import {categories} from "@/lib/secretary-personal";
import {logoutAction} from "../../login/actions";
import QuickCapture from "./quick-capture";
export const runtime="edge";
export const dynamic="force-dynamic";
const clock=(s:string)=>new Intl.DateTimeFormat("zh-TW",{timeZone:"Asia/Taipei",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(s));
const countLabel=(r:{error:unknown,count:number|null})=>r.error||r.count===null?"—":String(r.count);
export default async function SheepApp(){
 const current=await requireRole(["editor","admin","owner"]);const db=await createSupabaseServerClient();const uid=current.user.id;
 const d=briefingDate(new Date());
 const tasks=()=>db.from("sales_follow_up_tasks").select("id",{count:"exact",head:true}).eq("assigned_to",uid).eq("status","open");
 const [todayTasks,lateTasks,showing,report,inbox,life,agenda,recent,prefs]=await Promise.all([
 tasks().gte("due_at",d.start).lt("due_at",d.end),
 tasks().lt("due_at",d.start),
 tasks().eq("showing_status","confirmed").gte("showing_at",d.start).lt("showing_at",d.end),
 tasks().eq("task_type","owner_report").lt("due_at",d.end),
 db.from("secretary_inbox").select("id",{count:"exact",head:true}).eq("user_id",uid).eq("state","open"),
 db.from("secretary_personal_activities").select("id,activity_date,category,start_time,status,notes").eq("user_id",uid).in("activity_date",[d.day,d.tomorrow]).neq("status","cancelled").order("activity_date").order("start_time").limit(12),
 db.from("sales_follow_up_tasks").select("id,title,showing_at,showing_status").eq("assigned_to",uid).eq("status","open").eq("showing_status","confirmed").gte("showing_at",d.start).lt("showing_at",d.tomorrowEnd).order("showing_at").limit(12),
 db.from("secretary_inbox").select("id,raw_text,state,created_at").eq("user_id",uid).order("created_at",{ascending:false}).limit(5),
 db.from("secretary_personal_preferences").select("briefing_time,morning_time,morning_enabled,morning_label").eq("user_id",uid).maybeSingle()
 ]);
 const dataErrors=[todayTasks,lateTasks,showing,report,inbox,life,agenda,recent,prefs].some(r=>Boolean(r.error));
 const label=current.profile.display_name||"您好";
 return <main className="sheep-main">
 <header className="sheep-header"><div className="sheep-identity"><img src="/sheep/icon-192.png" alt="小羊咩咩" width={58} height={58}/><div><h1>小羊咩咩</h1><p>{d.day}・{label}</p></div></div><Link className="sheep-inline" href="/admin/ai-secretary">完整後台</Link></header>
 <section className="sheep-hero"><div><p className="sheep-kicker">今天想記下什麼？</p><h2>生活與工作，<br/>交給咩咩整理。</h2><p>說話或輸入文字，先存原文，再由 AI 分流。</p></div><img src="/sheep/icon-512.png" alt="" width={116} height={116}/></section>
 <QuickCapture />
 {dataErrors?<p className="sheep-notice" role="alert">部分資料暫時讀取失敗；「—」不是零筆，請稍後重新整理。</p>:null}
 <section className="sheep-section" aria-label="今日簡報"><div className="sheep-section-head"><h2>今日簡報</h2><Link href="/admin/ai-secretary">完整清單</Link></div><div className="sheep-metrics">
 {[[countLabel(todayTasks),"今日工作","/admin/ai-secretary#today"],[countLabel(showing),"已確認帶看","/admin/sales-tasks"],[countLabel(lateTasks),"逾期工作","/admin/ai-secretary#overdue"],[countLabel(report),"到期屋主回報","/admin/ai-secretary#seller"],[countLabel(inbox),"待整理紀錄","/admin/ai-secretary/inbox"]].map(([n,name,href])=><Link href={href} key={name} className="sheep-metric"><strong>{n}</strong><span>{name}</span></Link>)}
 </div><p className="sheep-small">工作及回報統計限本人已分派的任務，分類可能重疊。</p></section>
 <section className="sheep-section"><div className="sheep-section-head"><h2>今日與明日行程</h2><Link href="/admin/ai-secretary/personal">新增／管理</Link></div>
 {prefs.data?.morning_enabled?<div className="sheep-routine">{prefs.data.morning_time.slice(0,5)} · {prefs.data.morning_label}（每日計畫）</div>:null}
 {life.error||agenda.error?<p className="sheep-small">行程暫時無法完整讀取。</p>:!life.data?.length&&!agenda.data?.length?<p className="sheep-empty">目前沒有已登錄行程。</p>:null}
 {life.data?.map(x=><article className="sheep-event" key={x.id}><span className="sheep-time">{x.activity_date===d.day?"今天":"明天"}<br/>{x.start_time?.slice(0,5)||"未定"}</span><div><strong>{categories[x.category as keyof typeof categories]||x.category}</strong><p>{x.notes||"—"} · {x.status==="completed"?"已完成":"預計"}</p></div></article>)}
 {agenda.data?.map(x=><article className="sheep-event" key={x.id}><span className="sheep-time">{briefingDate(new Date(x.showing_at!)).day===d.day?"今天":"明天"}<br/>{clock(x.showing_at!)}</span><div><strong>{x.title}</strong><p>帶看 · 已確認</p></div></article>)}
 </section>
 <section className="sheep-section"><div className="sheep-section-head"><h2>常用功能</h2></div><div className="sheep-actions">
 {[[ "✎","案件口述","/admin/case-tracking/quick-entry"],["◷","生活與運動","/admin/ai-secretary/personal"],["▤","案件追蹤","/admin/case-tracking"],["◎","客戶管理","/admin/people"],["▣","私人收件匣","/admin/ai-secretary/inbox"],["⚙","習慣設定","/admin/ai-secretary/personal"]].map(([icon,name,href])=><Link key={name} href={href}><span aria-hidden="true">{icon}</span>{name}</Link>)}</div></section>
 <section className="sheep-section"><div className="sheep-section-head"><h2>最近隨手記</h2><Link href="/admin/ai-secretary/inbox">查詢全部</Link></div>{recent.error?<p className="sheep-small">紀錄暫時無法讀取。</p>:!recent.data?.length?<p className="sheep-empty">還沒有紀錄。</p>:recent.data.map(x=><article className="sheep-record" key={x.id}><span>{x.state==="processed"?"已整理":"待整理"} · {briefingDate(new Date(x.created_at)).day} {clock(x.created_at)}</span><p>{x.raw_text}</p></article>)}</section>
 <details className="sheep-install"><summary>安裝小羊咩咩到主畫面</summary><p>iPhone／iPad：Safari → 分享 → 加入主畫面 → 開啟為網頁 App → 加入。首次可能需要登入。此版本需要連線，暫未啟用推播通知。</p></details>
 <form action={logoutAction} className="sheep-logout"><button type="submit">登出</button></form>
 <nav className="sheep-bottom" aria-label="小羊導覽"><Link href="/admin/ai-secretary/app" aria-current="page"><span>⌂</span>首頁</Link><Link href="/admin/ai-secretary/inbox"><span>✎</span>紀錄</Link><Link href="/admin/ai-secretary/personal"><span>◷</span>行程</Link><Link href="/admin/ai-secretary"><span>▤</span>簡報</Link></nav>
 </main>;
}
