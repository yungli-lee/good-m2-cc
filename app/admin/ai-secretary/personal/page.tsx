import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { taipeiDay } from "@/lib/case-tracking";
import PersonalForm from "./personal-form";
export const runtime="edge";export const dynamic="force-dynamic";
export default async function PersonalPage(){
 const current=await requireRole(["editor","admin","owner"]);const db=await createSupabaseServerClient();const today=taipeiDay(new Date());
 const [prefs,activities]=await Promise.all([db.from("secretary_personal_preferences").select("briefing_time,morning_time,morning_enabled,morning_label").eq("user_id",current.user.id).maybeSingle(),db.from("secretary_personal_activities").select("id,activity_date,category,start_time,duration_minutes,distance_km,status,notes,source").eq("user_id",current.user.id).order("activity_date",{ascending:false}).order("created_at",{ascending:false}).limit(100)]);
 return <main className="section"><div className="container"><div className="actions" style={{justifyContent:"space-between"}}><h1>個人行程與生活紀錄</h1><Link className="button ghost" href="/admin/ai-secretary">返回 AI 小秘書</Link></div>{prefs.error||activities.error?<p className="notice" role="alert">個人活動資料表尚未完成部署或讀取失敗，暫停寫入。</p>:<PersonalForm today={today} prefs={prefs.data} rows={activities.data||[]}/>}</div></main>;
}
