import type {SupabaseClient} from "@supabase/supabase-js";
import {intakeEvent,readLimited,imageMime,maxBytes,secretaryBucket,validLineUser} from "@/lib/secretary-line";
import type {LineEvent} from "@/lib/secretary-line";
import {secretaryCommand} from "@/lib/secretary-commands";
import {secretaryCommandReply} from "@/lib/secretary-line-commands";
// Do not use legacy fallback recipients for incoming private data. A sender must map to exactly one account.
export async function boundOperator(db:SupabaseClient,lineId:string){
 if(!validLineUser(lineId))return null;
 const r=await db.from("sales_line_recipients").select("user_id").eq("line_user_id",lineId).limit(2);if(r.error)throw Error("binding_lookup");if(r.data?.length!==1)return null;
 const id=r.data[0].user_id;
 const p=await db.from("profiles").select("id,role").eq("id",id).is("deleted_at",null).maybeSingle();if(p.error)throw Error("profile_lookup");return p.data&&["owner","admin","editor"].includes(p.data.role)?id:null;
}
export async function receiveSecretaryLine(db:SupabaseClient,event:LineEvent,token:string,siteUrl:string){
 const item=intakeEvent(event);if(!item)return "ignored";
 const uid=await boundOperator(db,item.user);if(!uid)return "ignored";
 const command=item.kind==="text"?secretaryCommand(item.text):null;
 if(command){
 if(event.replyToken&&token){const message=await secretaryCommandReply(db,uid,command,siteUrl);await fetch("https://api.line.me/v2/bot/message/reply",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({replyToken:event.replyToken,messages:[{type:"text",text:message}]}),signal:AbortSignal.timeout(7000)}).catch(()=>null);}
 return "command";
 }
 const captured=await db.rpc("secretary_capture_line_message",{p_user_id:uid,p_message_id:item.messageId,p_kind:item.kind,p_raw_text:item.text,p_file_name:item.name});
 if(captured.error)throw Error("capture_failed");const id=captured.data as string|null;if(!id)return "ignored";
 const row=await db.from("secretary_line_messages").select("status").eq("inbox_id",id).eq("user_id",uid).single();if(row.error)throw Error("metadata_failed");
 let status=row.data.status as string;
 if(item.kind!=="text"&&["pending","failed"].includes(status)){
 const path=uid+"/"+id+"/content";
 try{
 if(item.external||!token||item.size!==null&&item.size>maxBytes)throw Error(item.external?"external_content":!token?"missing_token":"too_large");
 // Fixed LINE API origin, never fetch user links or externally hosted content.
 const res=await fetch("https://api-data.line.me/v2/bot/message/"+item.messageId+"/content",{headers:{authorization:"Bearer "+token},signal:AbortSignal.timeout(15000),redirect:"error"});
 if(!res.ok)throw Error(res.status===404||res.status===410?"expired":"download_failed");
 const bytes=await readLimited(res);
 const mime=item.kind==="image"?imageMime(bytes):null;
 if(item.kind==="image"&&!mime)throw Error("unsupported_image");
 const upload=await db.storage.from(secretaryBucket).upload(path,bytes,{contentType:mime||"application/octet-stream",upsert:true});
 if(upload.error)throw Error("upload_failed");
 const meta=await db.from("secretary_line_messages").update({status:"stored",storage_path:path,size_bytes:bytes.byteLength,mime_type:mime||"application/octet-stream",error_code:null}).eq("inbox_id",id).eq("user_id",uid);if(meta.error)throw Error("metadata_failed");
 status="stored";
 }catch(e){
 const code=e instanceof Error?e.message:"download_failed";
 const terminal=["external_content","too_large","expired","unsupported_image","empty"].includes(code);
 status=terminal?"rejected":"failed";
 const meta=await db.from("secretary_line_messages").update({status,error_code:["external_content","too_large","expired","unsupported_image","empty","missing_token","download_failed","upload_failed","metadata_failed"].includes(code)?code:"download_failed"}).eq("inbox_id",id).eq("user_id",uid).neq("status","stored");if(meta.error)throw Error("metadata_failed");
 if(!terminal)throw Error("retry_attachment");
 }
 }
 if(event.replyToken&&token){
 const message=status==="stored"?"已收到附件並保存至私人收件匣。":status==="not_applicable"?"已記下文字／連結。":"已保存附件紀錄，但檔案未成功取得，請重新傳送（單檔上限 10 MB）。";
 // Acknowledgement only; never return sensitive content in the reply. LINE reply tokens are single-use.
 await fetch("https://api.line.me/v2/bot/message/reply",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({replyToken:event.replyToken,messages:[{type:"text",text:"小羊："+message+"\n"+siteUrl+"/admin/ai-secretary/inbox"}]}),signal:AbortSignal.timeout(7000)}).catch(()=>null);
 }
 return "captured";
}
