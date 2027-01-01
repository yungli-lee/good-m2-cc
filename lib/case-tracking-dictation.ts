import { taipeiDay, validTrackingId } from "./case-tracking.ts";
export const dictationTypes={owner_report:"屋主回報",follow_up:"聯繫／需求訪談",showing:"帶看",matching:"物件媒合",other:"議價／修繕／其他"} as const;
export type DraftType=keyof typeof dictationTypes;
export type CaseOption={id:string;label:string;code?:string|null;kind:"property"|"person"};
export type ParsedDraft={propertyHint:string;personHint:string;type:DraftType|"";status:"completed"|"open"|"";channel:string;date:string;content:string;outcome:string;nextAction:string;nextDate:string;source:string};
export type EditableDraft=ParsedDraft&{id:string;nextId:string;propertyId:string;personId:string;createNext:boolean};
const clean=(v:unknown,n:number)=>typeof v==="string"?v.trim().slice(0,n):"";
export function validDay(s:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;}
export function parseModelDrafts(value:unknown,source:string):ParsedDraft[]{
 const obj=value as {entries?:unknown}; if(!obj||!Array.isArray(obj.entries)||!obj.entries.length||obj.entries.length>4)throw Error("invalid_parse");
 let cursor=0;
 const drafts:ParsedDraft[]=obj.entries.map((raw):ParsedDraft=>{
 const r=raw as Record<string,unknown>;
 if(!r||typeof r!=="object")throw Error("invalid_parse");
 const excerpt=clean(r.source,1500);if(!excerpt)throw Error("unverified_excerpt");
 const index=source.indexOf(excerpt,cursor);
 if(index<0||/[\p{L}\p{N}]/u.test(source.slice(cursor,index)))throw Error("unverified_excerpt");
 cursor=index+excerpt.length;
 const hint=(v:unknown)=>{const h=clean(v,120);return h&&excerpt.includes(h)?h:"";};
 const type=clean(r.type,30),date=clean(r.date,10),nextDate=clean(r.nextDate,10);
 return {source:excerpt,propertyHint:hint(r.propertyHint),personHint:hint(r.personHint),type:Object.hasOwn(dictationTypes,type)?type as DraftType:"",
 status:r.status==="completed"||r.status==="open"?r.status:"",channel:clean(r.channel,40),date:validDay(date)?date:"",
 content:clean(r.content,600)||excerpt,outcome:clean(r.outcome,300),nextAction:clean(r.nextAction,200),nextDate:validDay(nextDate)?nextDate:""};
 });
 if(/[\p{L}\p{N}]/u.test(source.slice(cursor)))throw Error("unverified_excerpt");
 return drafts;
}
const norm=(s:string)=>s.normalize("NFKC").replace(/\s+/g,"").toLocaleLowerCase();
export function matchCaseHint(hint:string,options:CaseOption[],kind:CaseOption["kind"]){
 const h=norm(hint);if(!h)return "";
 const pool=options.filter(x=>x.kind===kind);
 const exact=pool.filter(x=>norm(x.label)===h||Boolean(x.code&&norm(x.code)===h));
 if(exact.length===1)return exact[0].id;if(exact.length>1||h.length<3)return "";
 const partial=pool.filter(x=>norm(x.label).includes(h)||h.includes(norm(x.label))||Boolean(x.code&&h.includes(norm(x.code))));
 return partial.length===1?partial[0].id:"";
}
export function manualDraft(source:string):ParsedDraft{return {propertyHint:"",personHint:"",type:"",status:"",channel:"",date:"",content:source,outcome:"",nextAction:"",nextDate:"",source};}
export function draftNotes(d:ParsedDraft){
 return [["聯繫方式",d.channel],["聯繫內容",d.content],["客戶反應／結果",d.outcome],["後續行動",d.nextAction],["下次跟進日期",d.nextDate],["口述原文",d.source]].filter(x=>x[1]).map(([k,v])=>k+"："+v).join("\n");
}
export function validateDraft(d:EditableDraft,today:string):string{
 if(!validTrackingId(d.id)||!validTrackingId(d.nextId)||d.id===d.nextId)return "紀錄識別碼無效";
 if(!d.propertyId&&!d.personId)return "請確認對應物件或客戶";
 if((d.propertyId&&!validTrackingId(d.propertyId))||(d.personId&&!validTrackingId(d.personId)))return "案件識別碼無效";
 if(!Object.hasOwn(dictationTypes,d.type))return "請確認類型";
 if(d.type==="owner_report"&&!d.propertyId)return "屋主回報須關聯物件";
 if(d.status!=="completed"&&d.status!=="open")return "請確認已完成或待辦";
 if(!validDay(d.date))return "請確認實際紀錄日期或待辦日期";
 if(d.status==="completed"&&d.date>today)return "未來的行動不能登錄為已完成";
 if(!d.content.trim()||draftNotes(d).length>2000)return "內容必填，整筆含原文不超過 2000 字";
 if(d.nextDate&&(!validDay(d.nextDate)||d.nextDate<d.date))return "下次跟進日期不可早於本次";
 if(d.createNext&&(d.status!=="completed"||!d.nextAction.trim()||!d.nextDate||d.nextDate<today))return "另建待辦需有後續行動及今日以後日期";
 return "";
}
export function buildTaskRows(d:EditableDraft,userId:string,now:Date){
 const today=taipeiDay(now);
 const when=d.status==="completed"&&d.date===today?now.toISOString():new Date(d.date+(d.status==="completed"?"T12:00:00+08:00":"T09:00:00+08:00")).toISOString();
 const common={property_id:d.propertyId||null,person_id:d.personId||null,assigned_to:userId,created_by:userId,priority:"normal"};
 const rows:Array<{id:string;title:string;task_type:string;status:string;notes:string;due_at:string;completed_at:string|null;showing_status:string|null;property_id:string|null;person_id:string|null;assigned_to:string;created_by:string;priority:string}>=[{...common,id:d.id,title:dictationTypes[d.type as DraftType],task_type:d.type,status:d.status,notes:draftNotes(d),due_at:when,completed_at:d.status==="completed"?when:null,showing_status:d.type==="showing"?(d.status==="completed"?"completed":"pending_confirmation"):null}];
 if(d.createNext)rows.push({...common,id:d.nextId,title:(d.nextAction.length>120?d.nextAction.slice(0,117)+"…":d.nextAction),task_type:"follow_up",status:"open",notes:d.nextAction,due_at:new Date(d.nextDate+"T09:00:00+08:00").toISOString(),completed_at:null,showing_status:null});
 return rows;
}
