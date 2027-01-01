export type TrackingKind = "property" | "person";
export type TrackingTask = { id:string; title:string; task_type:string; status:string; due_at:string; completed_at:string|null; notes:string|null; property_id:string|null; person_id:string|null };
export type TrackingCase = { id:string; label:string; detail:string; status:string; kind:TrackingKind };
export const reportTypes = {
 property: {owner_report:"屋主回報",follow_up:"屋主聯繫／開發",showing:"帶看紀錄",other:"議價／修繕／其他"},
 person: {follow_up:"客戶關懷／需求訪談",matching:"物件媒合",showing:"帶看紀錄",other:"議價／其他"}
} as const;
export function taipeiDay(value:Date|string) {
 return new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Taipei",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(value));
}
export function addDays(day:string, days:number) {
 const d=new Date(day+"T00:00:00Z"); d.setUTCDate(d.getUTCDate()+days); return d.toISOString().slice(0,10);
}
export function trackingSummary(c:TrackingCase,tasks:TrackingTask[],today:string) {
 const related=tasks.filter(t=>c.kind==="property"?t.property_id===c.id:t.person_id===c.id);
 const completed=related.filter(t=>t.status==="completed"&&t.completed_at).sort((a,b)=>Date.parse(b.completed_at!)-Date.parse(a.completed_at!));
 const reports=completed.filter(t=>c.kind==="property"?t.task_type==="owner_report":["follow_up","matching","showing"].includes(t.task_type));
 const latest=reports[0];
 const active=c.kind==="property"?c.status==="published":c.status==="active";
 const next=latest&&active?addDays(taipeiDay(latest.completed_at!),7):null;
 const open=related.filter(t=>t.status==="open").sort((a,b)=>Date.parse(a.due_at)-Date.parse(b.due_at));
 const state=!active?"inactive":!latest?"missing":next!<today?"overdue":next===today?"today":"current";
 return {related,completed,latest,next,open,state};
}
export function matchesCase(c:TrackingCase,q:string) {return (c.label+" "+c.detail).toLocaleLowerCase().includes(q.trim().toLocaleLowerCase());}
export function validTrackingId(id:string){return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);}
