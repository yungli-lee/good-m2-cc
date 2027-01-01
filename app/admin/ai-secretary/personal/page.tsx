import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {selectedInboxText} from "@/lib/secretary-inbox";
import { taipeiDay,validTrackingId } from "@/lib/case-tracking";
import PersonalForm from "./personal-form";
export const runtime="edge";export const dynamic="force-dynamic";
export default async function PersonalPage({searchParams}:{searchParams:Promise<{inbox?:string;segment?:string;category?:string}>}){
 const current=await requireRole(["editor","admin","owner"]);const db=await createSupabaseServerClient();const today=taipeiDay(new Date());
 const query=await searchParams;let initialText="";if(validTrackingId(query.inbox||"")){const r=await db.from("secretary_inbox").select("raw_text,segments").eq("id",query.inbox!).eq("user_id",current.user.id).maybeSingle();if(r.data&&!r.error)initialText=selectedInboxText(r.data.raw_text,r.data.segments,query.segment);}
 const [prefs,activities]=await Promise.all([db.from("secretary_personal_preferences").select("briefing_time,morning_time,morning_enabled,morning_label").eq("user_id",current.user.id).maybeSingle(),db.from("secretary_personal_activities").select("id,activity_date,category,start_time,duration_minutes,distance_km,status,notes,source").eq("user_id",current.user.id).order("activity_date",{ascending:false}).order("created_at",{ascending:false}).limit(100)]);
 return <main className="section"><div className="container"><div className="actions" style={{justifyContent:"space-between"}}><h1>個人行程、生活與工作紀要</h1><Link className="button ghost" href="/admin/ai-secretary/inbox">返回隨手記</Link><Link className="button ghost" href="/admin/ai-secretary">返回 小羊 AI 秘書</Link></div>{prefs.error||activities.error?<p className="notice" role="alert">個人活動資料表尚未完成部署或讀取失敗，暫停寫入。</p>:<PersonalForm today={today} prefs={prefs.data} rows={activities.data||[]} initialText={initialText} initialCategory={query.category==="work"?"work":""}/>}</div></main>;
}
