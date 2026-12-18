"use server";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { districtTowns } from "@/lib/school-districts";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const schema = z.object({
 level: z.enum(["elementary","junior"]),
 town: z.string().refine(v=>!v || districtTowns.includes(v)).transform(v=>v||null),
 village: z.string().max(60).transform(v=>v.trim()||null),
 neighbor_mode: z.enum(["all","include","exclude","complex"]),
 neighbor_numbers: z.array(z.number().int().positive().max(999)).max(999),
 address_condition: z.string().max(4000),
 rule_kind: z.enum(["basic","shared","mixed","free"]),
 school_names: z.array(z.string().min(1).max(100)).min(1).max(30),
 review_status: z.enum(["pending","confirmed"]),
 active: z.boolean()
}).superRefine((v,ctx)=>{
 if (["include","exclude"].includes(v.neighbor_mode) && !v.neighbor_numbers.length) ctx.addIssue({code:"custom",message:"請填鄰別"});
 if (v.rule_kind==="shared" && v.school_names.length<2) ctx.addIssue({code:"custom",message:"共同學區至少兩所學校"});
 if(v.review_status==="confirmed" && (!v.town || v.neighbor_mode==="complex" || ["mixed","free"].includes(v.rule_kind))) ctx.addIssue({code:"custom",message:"複雜、自由學區須先拆分、確認地理條件"});
});
export async function saveDistrictRule(form: FormData) {
 await requireRole(["admin","owner"]);
 const get = (k:string)=>String(form.get(k)??"");
 const id=get("id");
 const where = id && z.string().uuid().safeParse(id).success ? "/admin/school-districts/"+id : "/admin/school-districts/new";
 const numbers=get("neighbor_numbers").trim();
 const parsed=schema.safeParse({
  level:get("level"),town:get("town"),village:get("village"),neighbor_mode:get("neighbor_mode"),
  neighbor_numbers:numbers?[...new Set(numbers.split(/[、,，\s]+/).map(Number))].sort((a,b)=>a-b):[],
  address_condition:get("address_condition"),rule_kind:get("rule_kind"),
  school_names:[...new Set(get("school_names").split(/[、,，\n]+/).map(s=>s.trim()).filter(Boolean))],
  review_status:get("review_status"),active:get("active")==="true"
 });
 if(!parsed.success) redirect(where+"?error=invalid");
 const supabase=await createSupabaseServerClient();
 if(id){
  if(!z.string().uuid().safeParse(id).success || !get("updated_at")) redirect(where+"?error=invalid");
  const {data,error}=await supabase.from("school_district_rules").update(parsed.data).eq("id",id).eq("updated_at",get("updated_at")).select("id").maybeSingle();
  if(error||!data) redirect(where+"?error=conflict");
 } else {
  const {error}=await supabase.from("school_district_rules").insert(parsed.data);
  if(error) redirect(where+"?error=save");
 }
 revalidatePath("/admin/school-districts");
 redirect("/admin/school-districts?saved=1");
}

const importedSchema = z.object({
 source_key:z.string().min(1).max(150),source_row_key:z.string().min(1).max(150),
 level:z.enum(["elementary","junior"]),town:z.string().refine(v=>districtTowns.includes(v)).nullable(),
 village:z.string().max(60).nullable(),neighbor_mode:z.enum(["all","include","exclude","complex"]),
 neighbor_numbers:z.array(z.number().int().positive().max(999)).max(999),
 address_condition:z.string().max(4000),rule_kind:z.enum(["basic","shared","mixed","free"]),
 school_names:z.array(z.string().min(1).max(100)).min(1).max(30),
 source_school:z.string().min(1).max(100),source_page:z.number().int().positive(),
 source_date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),source_document:z.string().min(1).max(250),
 source_text:z.string().min(1).max(12000),source_clause:z.string().min(1).max(4000)
}).superRefine((r,ctx)=>{
 if (r.rule_kind==="shared"&&r.school_names.length<2)ctx.addIssue({code:"custom",message:"共同學區需至少兩校"});
 if (["include","exclude"].includes(r.neighbor_mode)&&!r.neighbor_numbers.length)ctx.addIssue({code:"custom",message:"缺少鄰別"});
});
export async function importDistrictRules(form:FormData){
 await requireRole(["admin","owner"]);
 const file=form.get("file");
 if(!(file instanceof File)||file.size>950_000||!file.size||form.get("confirmed")!=="yes")redirect("/admin/school-districts/import?error=invalid");
 let raw:unknown;
 try {raw=JSON.parse(await file.text());}catch{redirect("/admin/school-districts/import?error=invalid");}
 const parsed=z.array(importedSchema).min(1).max(2000).safeParse(raw);
 if(!parsed.success||new Set(parsed.data.map(r=>r.source_key)).size!==parsed.data.length)redirect("/admin/school-districts/import?error=invalid");
 const db=await createSupabaseServerClient();
 // A single insert transaction; duplicate source keys never overwrite manual edits.
 const {error}=await db.from("school_district_rules").upsert(parsed.data.map(r=>({...r,review_status:"pending",active:true})),{onConflict:"source_key",ignoreDuplicates:true});
 if(error)redirect("/admin/school-districts/import?error=save");
 revalidatePath("/admin/school-districts");
 redirect("/admin/school-districts?saved=1");
}
