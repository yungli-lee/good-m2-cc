import { NextResponse } from "next/server";
import { requireApiRole,apiError } from "@/lib/auth-api";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { taipeiDay,validTrackingId } from "@/lib/case-tracking";
import { validatePersonal,toPersonalRow,validTime } from "@/lib/secretary-personal";
import type { PersonalDraft } from "@/lib/secretary-personal";
import { revalidatePath } from "next/cache";
export const runtime="edge";
export async function POST(req:Request){
 const auth=await requireApiRole(["editor","admin","owner"]);if(auth.response)return auth.response;
 const b=await req.json().catch(()=>null);if(!b||b.confirmed!==true)return apiError("請確認後儲存。",422);
 const db=await createSupabaseServerClient();const uid=auth.current.user.id;
 if(b.kind==="preferences"){
 const label=typeof b.label==="string"?b.label.trim():"";
 if(typeof b.briefingTime!=="string"||!validTime(b.briefingTime)||typeof b.morningTime!=="string"||!validTime(b.morningTime)||typeof b.enabled!=="boolean"||!label||label.length>120)return apiError("設定格式不正確。",422);
 const r=await db.from("secretary_personal_preferences").upsert({user_id:uid,briefing_time:b.briefingTime,morning_time:b.morningTime,morning_enabled:b.enabled,morning_label:label,updated_at:new Date().toISOString()},{onConflict:"user_id"}).select("user_id").single();
 if(r.error||!r.data)return apiError("設定未儲存，請確認測試資料表。",503);
 }else if(b.kind==="activity"||b.kind==="update"){
 const fields=["category","date","startTime","durationMinutes","distanceKm","status","notes","source"] as const;
 if(!b.draft||fields.some(k=>typeof b.draft[k]!=="string")||typeof b.id!=="string"||!validTrackingId(b.id))return apiError("紀錄格式不正確。",422);
 const d=Object.fromEntries(fields.map(k=>[k,b.draft[k].trim()])) as PersonalDraft;const problem=validatePersonal(d,taipeiDay(new Date()));if(problem)return apiError(problem,422);
 const row=toPersonalRow(d,uid,b.id);
 const r=b.kind==="update"?await db.from("secretary_personal_activities").update({...row,updated_at:new Date().toISOString()}).eq("id",b.id).eq("user_id",uid).select("id").single():await db.from("secretary_personal_activities").insert(row).select("id").single();
 if(r.error||!r.data)return apiError("紀錄未確認儲存，請查閱是否已有紀錄。",409);
 }else return apiError("未知操作。",422);
 revalidatePath("/admin/ai-secretary/personal");revalidatePath("/admin/ai-secretary");return NextResponse.json({ok:true});
}
