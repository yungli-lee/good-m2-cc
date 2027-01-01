"use server";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { reportTypes,validTrackingId } from "@/lib/case-tracking";
import type { TrackingKind } from "@/lib/case-tracking";

export async function recordCaseReport(form:FormData) {
 const current=await requireRole(["editor","admin","owner"]);
 const kind=form.get("kind"); const id=String(form.get("id")||"");
 if((kind!=="property"&&kind!=="person")||!validTrackingId(id))redirect("/admin/case-tracking?error=invalid");
 const target="/admin/case-tracking?kind="+kind+"&id="+id;
 const type=String(form.get("type")||"");
 const labels:Record<string,string>=reportTypes[kind as TrackingKind];
 const notes=String(form.get("notes")||"").trim();
 if(!Object.hasOwn(labels,type)||!notes||notes.length>2000)redirect(target+"&error=invalid");
 const db=await createSupabaseServerClient();
 const {data,error}=await db.from(kind==="property"?"properties":"people").select("id").eq("id",id).is("deleted_at",null).maybeSingle();
 if(error||!data)redirect(target+"&error=missing");
 const now=new Date().toISOString();
 // A completed task is an actual report, never a scheduled reminder. Keep earlier records intact.
 const saved=await db.from("sales_follow_up_tasks").insert({
 title:labels[type],task_type:type,notes,priority:"normal",status:"completed",
 due_at:now,completed_at:now,showing_status:type==="showing"?"completed":null,
 property_id:kind==="property"?id:null,person_id:kind==="person"?id:null,
 assigned_to:current.user.id,created_by:current.user.id
 }).select("id").single();
 if(saved.error||!saved.data)redirect(target+"&error=save");
 revalidatePath("/admin/case-tracking");revalidatePath("/admin/sales-tasks");revalidatePath("/admin");
 redirect(target+"&saved=1");
}
