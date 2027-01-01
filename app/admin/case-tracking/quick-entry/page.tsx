import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { selectedInboxText } from "@/lib/secretary-inbox";
import { taipeiDay,validTrackingId } from "@/lib/case-tracking";
import type { CaseOption } from "@/lib/case-tracking-dictation";
import DictationForm from "./dictation-form";
export const runtime="edge";
export const dynamic="force-dynamic";
export default async function QuickEntryPage({searchParams}:{searchParams:Promise<{kind?:string;id?:string;inbox?:string;segment?:string}>}){
 const current=await requireRole(["editor","admin","owner"]);
 const selected=await searchParams;const db=await createSupabaseServerClient();const options:CaseOption[]=[];let failed=false;
 for(let start=0;;start+=250){const r=await db.from("properties").select("id,title,listing_no").is("deleted_at",null).order("id").range(start,start+249);if(r.error){failed=true;break;}const rows=r.data||[];options.push(...rows.map(x=>({id:x.id,label:x.title,code:x.listing_no,kind:"property" as const})));if(rows.length<250)break;}
 for(let start=0;!failed;start+=250){const r=await db.from("people").select("id,display_name").is("deleted_at",null).order("id").range(start,start+249);if(r.error){failed=true;break;}const rows=r.data||[];options.push(...rows.map(x=>({id:x.id,label:x.display_name,kind:"person" as const})));if(rows.length<250)break;}
 let initialText="";if(validTrackingId(selected.inbox||"")){const r=await db.from("secretary_inbox").select("raw_text,segments").eq("id",selected.inbox!).eq("user_id",current.user.id).maybeSingle();if(r.data&&!r.error)initialText=selectedInboxText(r.data.raw_text,r.data.segments,selected.segment);}
 const initial=options.find(x=>x.id===selected.id&&x.kind===selected.kind);
 return <main className="section"><div className="container"><div className="actions" style={{justifyContent:"space-between"}}><h1>AI 口述案件追蹤</h1><Link className="button ghost" href="/admin/case-tracking">返回案件追蹤</Link></div>{failed?<p className="notice">案件清單讀取失敗，暫停新增。</p>:<DictationForm options={options} today={taipeiDay(new Date())} initial={initial} initialText={initialText}/>}</div></main>;
}
