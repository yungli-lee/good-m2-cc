export const secretaryBucket="secretary-private";
export const maxBytes=10*1024*1024;
export type LineEvent={type?:string;replyToken?:string;message?:{id?:string;type?:string;text?:string;fileName?:string;fileSize?:number;contentProvider?:{type?:string}};source?:{type?:string;userId?:string}};
export function validLineUser(s:unknown):s is string{return typeof s==="string"&&/^U[0-9a-fA-F]{32}$/.test(s);}
export function validMessageId(s:unknown):s is string{return typeof s==="string"&&/^\d{1,40}$/.test(s);}
export function safeFileName(s:unknown,fallback="附件"){const v=typeof s==="string"?s.replace(/[\x00-\x1f\x7f/\\]/g,"_").trim().slice(0,150):"";return v||fallback;}
export function intakeEvent(e:LineEvent){
 const m=e.message;
 if(e.type!=="message"||e.source?.type!=="user"||!validLineUser(e.source.userId)||!m||!validMessageId(m.id))return null;
 if(m.type==="text"){const text=typeof m.text==="string"?m.text.trim():"";if(!text||text.length>5000)return null;return {user:e.source.userId,messageId:m.id,kind:"text" as const,text,name:null,size:null,external:false};}
 if(m.type==="image"||m.type==="file")return {user:e.source.userId,messageId:m.id,kind:m.type,text:m.type==="image"?"LINE 圖片：待整理":"LINE 檔案："+safeFileName(m.fileName),name:safeFileName(m.fileName,m.type==="image"?"LINE 圖片":"LINE 附件"),size:typeof m.fileSize==="number"?m.fileSize:null,external:m.contentProvider?.type==="external"};
 return null;
}
export function extractLinks(text:string){return Array.from(new Set((text.match(/https?:\/\/[^\s<>"'，。；、）】]+/gi)||[]).map(x=>x.replace(/[),.;]+$/,"")).filter(x=>{try{const u=new URL(x);return ["http:","https:"].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}}))).slice(0,20);}
export function imageMime(bytes:Uint8Array){if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return "image/jpeg";if(bytes.length>=8&&[137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x))return "image/png";return null;}
export async function readLimited(response:Response,max=maxBytes){const n=Number(response.headers.get("content-length"));if(n>max)throw Error("too_large");const reader=response.body?.getReader();if(!reader)throw Error("no_body");const chunks:Uint8Array[]=[];let length=0;try{for(;;){const {done,value}=await reader.read();if(done)break;if(value){length+=value.byteLength;if(length>max){await reader.cancel();throw Error("too_large");}chunks.push(value);}}}finally{reader.releaseLock();}if(!length)throw Error("empty");const out=new Uint8Array(length);let off=0;for(const c of chunks){out.set(c,off);off+=c.length;}return out;}
