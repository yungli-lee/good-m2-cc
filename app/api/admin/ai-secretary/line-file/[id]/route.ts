import {requireApiRole,apiError} from "@/lib/auth-api";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import {validTrackingId} from "@/lib/case-tracking";
import {secretaryBucket,safeFileName} from "@/lib/secretary-line";
export const runtime="edge";export const dynamic="force-dynamic";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const auth=await requireApiRole(["editor","admin","owner"]);if(auth.response)return auth.response;
 const {id}=await params;if(!validTrackingId(id))return apiError("找不到附件。",404);
 const db=await createSupabaseServerClient(),uid=auth.current.user.id;
 const r=await db.from("secretary_line_messages").select("storage_path,file_name,status,mime_type,kind").eq("inbox_id",id).eq("user_id",uid).maybeSingle();
 if(r.error||r.data?.status!=="stored"||r.data.storage_path!==uid+"/"+id+"/content")return apiError("找不到附件。",404);
 const data=await db.storage.from(secretaryBucket).download(r.data.storage_path);if(data.error||!data.data)return apiError("附件無法讀取。",404);
 return new Response(data.data,{headers:{"Content-Type":"application/octet-stream","Content-Disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(safeFileName(r.data.file_name)+(r.data.kind==="image"&&r.data.mime_type==="image/jpeg"?".jpg":r.data.kind==="image"&&r.data.mime_type==="image/png"?".png":"")).replace(/['()*]/g,c=>"%"+c.charCodeAt(0).toString(16)),"X-Content-Type-Options":"nosniff","Cache-Control":"private, no-store"}});
}
