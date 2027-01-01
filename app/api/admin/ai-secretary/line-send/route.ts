import {NextResponse} from "next/server";
import {requireApiRole,apiError} from "@/lib/auth-api";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {getRequestContext} from "@/lib/supabase/env";
import {createClient} from "@supabase/supabase-js";
import {resolveSalesLineEnvironment} from "@/lib/sales-line-environment";
import {validTrackingId} from "@/lib/case-tracking";
import {boundOperator} from "@/lib/secretary-line-intake";
import {secretaryBucket} from "@/lib/secretary-line";
export const runtime="edge";
function cfg(name:string){const env=getRequestContext()?.env as Record<string,string|undefined>|undefined;return (env?.[name]||process.env[name]||"").trim();}
export async function POST(req:Request){
 const auth=await requireApiRole(["editor","admin","owner"]);if(auth.response)return auth.response;
 const scope=resolveSalesLineEnvironment(req.url,cfg);
 if(!scope||(scope.environment==="production"&&cfg("SALES_LINE_BINDING_ENABLED")!=="true")||cfg("SECRETARY_LINE_INBOX_ENABLED")!=="true")return apiError("LINE 小秘書尚未啟用。",503);
 const b=await req.json().catch(()=>null);if(!b||b.confirmed!==true||typeof b.id!=="string"||typeof b.retryKey!=="string"||!validTrackingId(b.id)||!validTrackingId(b.retryKey))return apiError("請確認傳送。",422);
 const db=await createSupabaseServerClient(),uid=auth.current.user.id;
 const key=cfg("SUPABASE_SERVICE_ROLE_KEY"),token=cfg("LINE_MESSAGING_CHANNEL_ACCESS_TOKEN");if(!key||!token)return apiError("LINE 設定未完成。",503);
 const service=createClient(scope.databaseUrl,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const recipient=await service.from("sales_line_recipients").select("line_user_id").eq("user_id",uid).maybeSingle();const lineId=recipient.data?.line_user_id;
 if(recipient.error||!lineId||await boundOperator(service,lineId)!==uid)return apiError("請先確認本人 LINE 帳號唯一綁定。",403);
 const row=await db.from("secretary_inbox").select("raw_text").eq("id",b.id).eq("user_id",uid).maybeSingle();if(row.error||!row.data)return apiError("找不到紀錄。",404);
 const a=await db.from("secretary_line_messages").select("storage_path,kind,status,mime_type,size_bytes").eq("inbox_id",b.id).eq("user_id",uid).maybeSingle();if(a.error)return apiError("附件資訊暫不可用。",503);
 const link=scope.siteUrl+"/admin/ai-secretary/inbox";
 const messages:Array<Record<string,string>>=[];
 if(a.data?.status==="stored"){
 const fileLink=scope.siteUrl+"/api/admin/ai-secretary/line-file/"+b.id;
 if(b.mode==="image"){
 if(a.data.kind!=="image"||!["image/jpeg","image/png"].includes(a.data.mime_type)||a.data.size_bytes>1024*1024||a.data.storage_path!==uid+"/"+b.id+"/content")return apiError("本圖不符合直接圖片回傳限制，請使用安全下載連結。",422);
 const signed=await db.storage.from(secretaryBucket).createSignedUrl(a.data.storage_path,300);if(signed.error||!signed.data)return apiError("圖片連結建立失敗。",503);
 messages.push({type:"image",originalContentUrl:signed.data.signedUrl,previewImageUrl:signed.data.signedUrl});
 } else messages.push({type:"text",text:"私人附件下載（須登入本人帳號）：\n"+fileLink});
 }else if(b.mode==="text"){
 messages.push({type:"text",text:row.data.raw_text.length>4800?row.data.raw_text.slice(0,4800)+"…\n完整原文："+link:row.data.raw_text});
 }else return apiError("沒有可回傳的附件。",422);
 try{const res=await fetch("https://api.line.me/v2/bot/message/push",{method:"POST",signal:AbortSignal.timeout(15000),headers:{authorization:"Bearer "+token,"content-type":"application/json","X-Line-Retry-Key":b.retryKey},body:JSON.stringify({to:lineId,messages})});if(!res.ok&&!(res.status===409&&res.headers.get("x-line-accepted-request-id")))return apiError("LINE 未接受傳送。",502);return NextResponse.json({ok:true});}catch{return apiError("LINE 傳送結果未確認。",502);}
}
