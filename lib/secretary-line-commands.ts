import type {SupabaseClient} from "@supabase/supabase-js";
import {briefingDate,helpText} from "./secretary-commands.ts";
import type {SecretaryCommand} from "./secretary-commands.ts";
// Service-role reads must have explicit owner filters. LINE replies deliberately contain counts only.
export async function secretaryCommandReply(db:SupabaseClient,uid:string,command:SecretaryCommand,siteUrl:string,now=new Date()){
 const link=siteUrl+"/admin/ai-secretary";
 if(command==="help")return helpText+"\n"+link;
 const d=briefingDate(now);
 const tasks=()=>db.from("sales_follow_up_tasks").select("id",{count:"exact",head:true}).eq("assigned_to",uid).eq("status","open");
 const personal=()=>db.from("secretary_personal_activities").select("id",{count:"exact",head:true}).eq("user_id",uid).eq("status","planned");
 const inbox=()=>db.from("secretary_inbox").select("id",{count:"exact",head:true}).eq("user_id",uid).eq("state","open");
 const count=(r:{error:unknown,count:number|null})=>{if(r.error||r.count===null)throw Error("count_unavailable");return r.count;};
 try{
 if(command==="report"){
 const [owner,buyer]=await Promise.all([tasks().eq("task_type","owner_report").lt("due_at",d.end),tasks().in("task_type",["follow_up","matching"]).lt("due_at",d.end)]);
 return "小羊・應回報／追蹤\n"+d.day+"\n本人已登錄到期屋主回報："+count(owner)+" 件\n本人已登錄到期聯繫／媒合："+count(buyer)+" 件\n完整物件及客戶回報清單（含未建回報紀錄）：\n"+link;
 }
 if(command==="todo"){
 const [overdue,nowDue,pending,planned]=await Promise.all([tasks().lt("due_at",d.start),tasks().gte("due_at",d.start).lt("due_at",d.end),inbox(),personal().lte("activity_date",d.day)]);
 return "小羊・待辦\n"+d.day+"\n逾期工作："+count(overdue)+" 件\n今日工作："+count(nowDue)+" 件\n今日及逾期私人待辦："+count(planned)+" 件\n待整理收件匣："+count(pending)+" 筆\n詳情：\n"+link;
 }
 const [dayTasks,showings,life,nextTasks,nextShowings,nextLife,pending]=await Promise.all([tasks().gte("due_at",d.start).lt("due_at",d.end),tasks().eq("showing_status","confirmed").gte("showing_at",d.start).lt("showing_at",d.end),personal().eq("activity_date",d.day),tasks().gte("due_at",d.end).lt("due_at",d.tomorrowEnd),tasks().eq("showing_status","confirmed").gte("showing_at",d.end).lt("showing_at",d.tomorrowEnd),personal().eq("activity_date",d.tomorrow),inbox()]);
 return "小羊・今日簡報\n"+d.day+"\n今日：工作待辦 "+count(dayTasks)+"、已確認帶看 "+count(showings)+"、私人計畫 "+count(life)+"\n明日：工作待辦 "+count(nextTasks)+"、已確認帶看 "+count(nextShowings)+"、私人計畫 "+count(nextLife)+"\n待整理紀錄："+count(pending)+" 筆\n分類可能重疊；詳情請登入：\n"+link;
 }catch{return "小羊目前無法完整讀取資料，請稍後再試或登入後台確認。\n"+link;}
}
