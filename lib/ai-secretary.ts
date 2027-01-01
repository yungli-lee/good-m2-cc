import { addDays,taipeiDay,trackingSummary } from "./case-tracking.ts";
import type { TrackingCase,TrackingTask } from "./case-tracking.ts";
export type SecretaryTask=TrackingTask&{showing_at:string|null;showing_status:string|null;assigned_to:string|null;priority:string};
export type AgendaItem={id:string;title:string;at:string;kind:"task"|"showing";status:string;propertyId:string|null;personId:string|null};
export const secretaryDefaults={briefingTime:"08:00",previousDay:true,leadMinutes:60,timezone:"Asia/Taipei"} as const;
export function agendaItems(tasks:SecretaryTask[],userId:string){
 const items:AgendaItem[]=[];
 for(const t of tasks){
 if(t.assigned_to!==userId||t.status!=="open")continue;
 items.push({id:t.id+":task",title:t.title,at:t.due_at,kind:"task",status:t.status,propertyId:t.property_id,personId:t.person_id});
 if(t.showing_at&&t.showing_status!=="cancelled"&&t.showing_status!=="completed")items.push({id:t.id+":showing",title:t.title,at:t.showing_at,kind:"showing",status:t.showing_status||"pending_confirmation",propertyId:t.property_id,personId:t.person_id});
 }
 return items.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.id.localeCompare(b.id));
}
export function partitionAgenda(items:AgendaItem[],today:string){
 return {overdue:items.filter(x=>taipeiDay(x.at)<today),today:items.filter(x=>taipeiDay(x.at)===today),tomorrow:items.filter(x=>taipeiDay(x.at)===addDays(today,1)),upcoming:items.filter(x=>taipeiDay(x.at)>addDays(today,1))};
}
export function reminderSlots(eventAt:string,leadMinutes:number=secretaryDefaults.leadMinutes){
 const date=Date.parse(eventAt);if(!Number.isFinite(date)||!Number.isInteger(leadMinutes)||leadMinutes<5||leadMinutes>1440)return [];
 const d=taipeiDay(eventAt);
 return [new Date(addDays(d,-1)+"T"+secretaryDefaults.briefingTime+":00+08:00").toISOString(),new Date(date-leadMinutes*60000).toISOString()].sort((a,b)=>Date.parse(a)-Date.parse(b));
}
export function reportQueue(cases:TrackingCase[],tasks:SecretaryTask[],today:string){
 const rank:Record<string,number>={overdue:0,today:1,missing:2,current:3,inactive:4};
 return cases.map(c=>({c,...trackingSummary(c,tasks,today)})).filter(x=>["overdue","today","missing"].includes(x.state)).sort((a,b)=>rank[a.state]-rank[b.state]||(a.next||"").localeCompare(b.next||"")||a.c.label.localeCompare(b.c.label,"zh-TW"));
}
export function ownerReportDraft(c:TrackingCase,tasks:SecretaryTask[],today:string){
 const start=addDays(today,-6);
 const related=tasks.filter(t=>t.property_id===c.id&&t.status==="completed"&&t.completed_at&&taipeiDay(t.completed_at)>=start&&taipeiDay(t.completed_at)<=today);
 const showing=related.filter(t=>t.task_type==="showing"&&t.showing_status==="completed").length;
 const owner=related.filter(t=>t.task_type==="owner_report").length;
 const follow=related.filter(t=>t.task_type==="follow_up"||t.task_type==="matching").length;
 const bullets=[
 showing?`帶看：本期已登錄完成帶看紀錄 ${showing} 筆。`:"帶看與詢問情形：【請依實際情況補充】",
 follow?`聯繫／媒合：本期已登錄完成紀錄 ${follow} 筆。`:"聯繫與媒合情形：【請依實際情況補充】",
 "買方反應及市場觀察：【請核對後補充】",
 "下一步與預定回報時間：【請確認後補充】"
 ];
 return {start,showing,owner,follow,related,text:`您好，我是阿勇。向您回報「${c.label}」近期銷售進度（${start} 至 ${today}）：\n\n${bullets.join("\n")}\n\n感謝您的信任，我會持續追蹤，有新的進展會再主動向您回報。\n阿勇 敬上`};
}
