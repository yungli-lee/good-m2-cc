import { taipeiDay } from "./case-tracking.ts";
import { validDay } from "./case-tracking-dictation.ts";
export const categories={swimming:"游泳",cycling:"公路車",exercise:"其他運動",rest:"休息",personal:"個人行程",work:"工作紀要／獨立待辦",other:"其他"} as const;
export type Category=keyof typeof categories;
export type PersonalDraft={category:Category|"";date:string;startTime:string;durationMinutes:string;distanceKm:string;status:"planned"|"completed"|"cancelled"|"";notes:string;source:string};
export const routineDefaults={briefingTime:"08:00",morningTime:"05:00",routineEnabled:false};
export function validTime(s:string){return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s);}
const str=(x:unknown,n:number)=>typeof x==="string"?x.trim().slice(0,n):"";
export function emptyPersonalDraft(source=""):PersonalDraft{return {category:"",date:"",startTime:"",durationMinutes:"",distanceKm:"",status:"",notes:source,source};}
export function parsePersonalModel(value:unknown,source:string):PersonalDraft{
 const r=value as Record<string,unknown>;if(!r||typeof r!=="object")throw Error("invalid");
 const category=str(r.category,20),date=str(r.date,10),startTime=str(r.startTime,5);
 const number=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)?String(v):str(v,20);
 return {category:Object.hasOwn(categories,category)?category as Category:"",date:validDay(date)?date:"",startTime:validTime(startTime)?startTime:"",durationMinutes:number(r.durationMinutes),distanceKm:number(r.distanceKm),status:r.status==="planned"||r.status==="completed"||r.status==="cancelled"?r.status:"",notes:str(r.notes,1000),source};
}
export function validatePersonal(d:PersonalDraft,today:string){
 if(!Object.hasOwn(categories,d.category))return "請確認活動類型";
 if(!validDay(d.date))return "請確認日期";
 if(d.startTime&&!validTime(d.startTime))return "開始時間無效";
 if(!["planned","completed","cancelled"].includes(d.status))return "請確認活動狀態";
 if(d.status==="completed"&&d.date>today)return "未來的活動不能登錄為已完成";
 if(d.durationMinutes&&(!/^\d+$/.test(d.durationMinutes)||Number(d.durationMinutes)<1||Number(d.durationMinutes)>1440))return "活動時間須為 1–1440 分鐘";
 if(d.distanceKm&&(!/^\d+(?:\.\d{1,2})?$/.test(d.distanceKm)||Number(d.distanceKm)<0||Number(d.distanceKm)>2000))return "距離格式無效";
 if(d.status!=="completed"&&(d.durationMinutes||d.distanceKm))return "未完成活動不能登錄實際運動量";
 if(d.notes.length>1000||d.source.length>1500)return "內容過長";
 return "";
}
export function actualDayStats(rows:{activity_date:string;category:string;status:string;duration_minutes:number|null}[],today:string){
 const done=rows.filter(x=>x.activity_date===today&&x.status==="completed");return {count:done.length,minutes:done.reduce((sum,x)=>sum+(x.duration_minutes||0),0)};
}
export function toPersonalRow(d:PersonalDraft,userId:string,id:string){
 return {id,user_id:userId,category:d.category,activity_date:d.date,start_time:d.startTime||null,duration_minutes:d.durationMinutes?Number(d.durationMinutes):null,distance_km:d.distanceKm?Number(d.distanceKm):null,status:d.status,notes:d.notes||null,source:d.source||null};
}
