export type InboxKind="case"|"life"|"work"|"unknown";
export type InboxSegment={kind:InboxKind;text:string};
export const inboxKinds:Record<InboxKind,string>={case:"案件／客戶追蹤",life:"日常生活／個人行程",work:"工作紀要／獨立待辦",unknown:"待確認分類"};
export function parseInboxSegments(value:unknown,raw:string):InboxSegment[]{
 const v=value as {segments?:unknown};if(!v||!Array.isArray(v.segments)||v.segments.length<1||v.segments.length>4)throw Error("invalid_segments");
 let cursor=0;
 const parts:InboxSegment[]=v.segments.map((part):InboxSegment=>{
 if(!part||typeof part!=="object"||typeof part.text!=="string")throw Error("invalid_part");
 const t=part.text.trim();const index=raw.indexOf(t,cursor);
 // Allow only punctuation or whitespace between exact source fragments. No dropped facts or reworded text.
 if(!t||index<0||/[\p{L}\p{N}]/u.test(raw.slice(cursor,index)))throw Error("source_mismatch");
 cursor=index+t.length;
 return {kind:Object.hasOwn(inboxKinds,part.kind)?part.kind as InboxKind:"unknown",text:t};
 });
 if(/[\p{L}\p{N}]/u.test(raw.slice(cursor)))throw Error("source_mismatch");
 return parts;
}
export function selectedInboxText(raw:string,segments:unknown,index:string|undefined):string{
 if(index===undefined)return raw;
 if(!/^[0-3]$/.test(index))return "";
 try{return parseInboxSegments({segments},raw)[Number(index)]?.text||"";}catch{return "";}
}
