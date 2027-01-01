import Link from "next/link";
import {requireRole} from "@/lib/auth";
import {createSupabaseServerClient} from "@/lib/supabase/server";
import InboxForm from "./inbox-form";
export const runtime="edge";export const dynamic="force-dynamic";
export default async function InboxPage(){
 const current=await requireRole(["editor","admin","owner"]);const db=await createSupabaseServerClient();const rows=await db.from("secretary_inbox").select("id,raw_text,segments,state,created_at").eq("user_id",current.user.id).order("created_at",{ascending:false}).limit(100);
 const media=rows.data?.length?await db.from("secretary_line_messages").select("inbox_id,kind,status,file_name,size_bytes,mime_type").eq("user_id",current.user.id).in("inbox_id",(rows.data||[]).map(x=>x.id)):{data:[],error:null};
 const enriched=(rows.data||[]).map(x=>({...x,line:media.data?.find(m=>m.inbox_id===x.id)||null}));
 return <main className="section"><div className="container"><div className="actions" style={{justifyContent:"space-between"}}><h1>小秘書・隨手記</h1><Link className="button ghost" href="/admin/ai-secretary">返回小秘書</Link></div>{rows.error||media.error?<p className="notice" role="alert">私人收件匣資料表尚未可用，暫停新增。</p>:<InboxForm rows={enriched}/>}</div></main>;
}
