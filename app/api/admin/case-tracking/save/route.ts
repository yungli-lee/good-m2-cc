import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireApiRole,apiError } from "@/lib/auth-api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { validateDraft,buildTaskRows } from "@/lib/case-tracking-dictation";
import type { EditableDraft } from "@/lib/case-tracking-dictation";
import { taipeiDay } from "@/lib/case-tracking";
export const runtime="edge";
export async function POST(request:Request){
 const auth=await requireApiRole(["editor","admin","owner"]);if(auth.response)return auth.response;
 const body=await request.json().catch(()=>null);
 if(body?.confirmed!==true||!Array.isArray(body.entries)||!body.entries.length||body.entries.length>4)return apiError("請先逐筆確認。",422);
 const fields=["id","nextId","propertyId","personId","type","status","date","channel","content","outcome","nextAction","nextDate","source","propertyHint","personHint"] as const;
 const drafts:EditableDraft[]=[];
 for(const item of body.entries){
 if(!item||typeof item!=="object"||fields.some(k=>typeof item[k]!=="string"||item[k].length>2000)||typeof item.createNext!=="boolean")return apiError("欄位格式不正確。",422);
 const entry=Object.fromEntries(fields.map(k=>[k,item[k].trim()])) as Omit<EditableDraft,"createNext">;
 drafts.push({...entry,createNext:item.createNext});
 }
 const now=new Date(),today=taipeiDay(now);const db=await createSupabaseServerClient();
 const seen=new Set<string>();
 for(const [i,d] of drafts.entries()){
 const problem=validateDraft(d,today);if(problem)return apiError("第 "+(i+1)+" 筆："+problem,422);
 for(const id of [d.id,...(d.createNext?[d.nextId]:[])]){if(seen.has(id))return apiError("重複紀錄識別碼。",422);seen.add(id);}
 for(const [table,id] of [["properties",d.propertyId],["people",d.personId]] as const){if(!id)continue;const r=await db.from(table).select("id").eq("id",id).is("deleted_at",null).maybeSingle();if(r.error||!r.data)return apiError("第 "+(i+1)+" 筆案件不存在或無權限，未寫入。",422);}
 }
 const rows=drafts.flatMap(d=>buildTaskRows(d,auth.current.user.id,now));
 // A single insert is atomic; never partially save a batch. Stable client IDs prevent duplicate writes on retry.
 const saved=await db.from("sales_follow_up_tasks").insert(rows).select("id");
 if(saved.error||saved.data?.length!==rows.length)return apiError("儲存未確認成功（若重送，請先查閱是否已有紀錄）；不會覆寫舊資料。",409);
 revalidatePath("/admin/case-tracking");revalidatePath("/admin/sales-tasks");revalidatePath("/admin");
 return NextResponse.json({count:drafts.length,tasks:rows.length-drafts.length});
}
