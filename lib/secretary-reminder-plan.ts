import {briefingDate} from "./secretary-commands.ts";
export type ReminderEvent={id:string;kind:"showing"|"personal";at:string;status:string;userId:string};
export type ReminderCandidate={kind:"briefing"|"lead";key:string;dueAt:string;eventAt?:string;eventKind?:"showing"|"personal"};
export const leadMinutes=60;
const validTime=(v:string)=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
export function plannedPersonalTime(date:string,time:string|null){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!time||!validTime(time.slice(0,5)))return null;
 const ts=Date.parse(date+"T"+time.slice(0,5)+":00+08:00");
 if(!Number.isFinite(ts)||briefingDate(new Date(ts)).day!==date)return null;
 return new Date(ts).toISOString();
}
// Generate candidates only in a bounded delivery window; previous-day agenda belongs to the daily briefing.
export function reminderCandidates(input:{userId:string;now:Date;events:ReminderEvent[];briefingTime?:string;activationAt:string;windowMinutes?:number}):ReminderCandidate[]{
 const {userId,now,events,activationAt}=input;
 const n=now.getTime(),activation=Date.parse(activationAt),window=input.windowMinutes??15;
 const time=input.briefingTime??"08:00";
 if(!userId||!Number.isFinite(n)||!Number.isFinite(activation)||!Number.isInteger(window)||window<1||window>60||!validTime(time))return [];
 const eligible=(due:number)=>Number.isFinite(due)&&due>=activation&&due<=n&&due>n-window*60000;
 const d=briefingDate(now),out:ReminderCandidate[]=[];
 const daily=Date.parse(d.day+"T"+time+":00+08:00");
 if(eligible(daily))out.push({kind:"briefing",key:userId+":briefing:"+d.day,dueAt:new Date(daily).toISOString()});
 for(const e of events){
 if(!e.id||e.userId!==userId||(e.kind==="showing"?e.status!=="confirmed":e.kind==="personal"?e.status!=="planned":true))continue;
 const at=Date.parse(e.at),due=at-leadMinutes*60000;
 if(at<=n||!eligible(due))continue;
 const eventAt=new Date(at).toISOString();
 out.push({kind:"lead",key:userId+":"+e.kind+":"+e.id+":"+eventAt,dueAt:new Date(due).toISOString(),eventAt,eventKind:e.kind});
 }
 const unique=new Map<string,ReminderCandidate>();for(const r of out)unique.set(r.key,r);
 return [...unique.values()].sort((a,b)=>a.dueAt.localeCompare(b.dueAt)||a.key.localeCompare(b.key));
}
export async function notificationRetryKey(environment:"preview"|"production",candidate:ReminderCandidate){
 const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("secretary:"+environment+":"+candidate.key)));
 digest[6]=(digest[6]&15)|80;digest[8]=(digest[8]&63)|128;
 const h=Array.from(digest.slice(0,16),x=>x.toString(16).padStart(2,"0")).join("");
 return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20);
}
