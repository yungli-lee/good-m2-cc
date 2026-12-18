import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { districtTowns, levelLabels, kindLabels, neighborLabels, type Rule } from "@/lib/school-districts";
export const runtime="edge";
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}){
 const current=await requireRole(["editor","admin","owner"]);
 const canEdit=current.profile.role!=="editor";
 const p=await searchParams;
 const page=Math.max(1,Math.min(10000,Number(p.page)||1));
 const db=await createSupabaseServerClient();
 let query=db.from("school_district_rules").select("*",{count:"exact"});
 if(p.level==="elementary"||p.level==="junior")query=query.eq("level",p.level);
 if(p.town==="all-county")query=query.is("town",null);
 else if(p.town&&districtTowns.includes(p.town))query=query.eq("town",p.town);
 if(p.review==="pending"||p.review==="confirmed")query=query.eq("review_status",p.review);
 if(p.active==="yes"||p.active==="no")query=query.eq("active",p.active==="yes");
 // Literal search across arrays and geographic/source text using a sanitized ILIKE filter.
 const q=(p.q||"").trim().slice(0,80).replace(/[%,_()."\\]/g," ");
 if(q)query=query.or(`village.ilike.%${q}%,source_school.ilike.%${q}%,source_clause.ilike.%${q}%`);
 const {data,error,count}=await query.order("town",{nullsFirst:false}).order("level").order("village",{nullsFirst:false}).order("id").range((page-1)*40,page*40-1);
 const href=(n:number)=>"/admin/school-districts?"+new URLSearchParams({...Object.fromEntries(Object.entries(p).filter((e):e is [string,string]=>typeof e[1]==="string"&&e[0]!=="saved")),page:String(n)});
 return <main className="section"><div className="container">
 <div className="admin-page-header"><div><h1>學區管理</h1><p className="muted">彰化縣國中小學區對照；官方原文保留，人工確認後才可供後續物件比對。</p></div>{canEdit&&<div className="admin-actions"><Link className="button ghost" href="/admin/school-districts/import">批次匯入</Link><Link className="button" href="/admin/school-districts/new">新增規則</Link></div>}</div>
 {p.saved&&<div className="notice">學區規則已儲存。</div>}{error&&<div className="notice">學區資料讀取失敗，請確認資料庫 migration。</div>}
 <form className="card card-body" method="get"><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",gap:12}}>
 <label className="field">學制<select name="level" defaultValue={p.level||""}><option value="">全部</option><option value="elementary">國小</option><option value="junior">國中</option></select></label>
 <label className="field">鄉鎮市<select name="town" defaultValue={p.town||""}><option value="">全部</option>{districtTowns.map(t=><option key={t}>{t}</option>)}<option value="all-county">全縣／自由學區</option></select></label>
 <label className="field">審核<select name="review" defaultValue={p.review||""}><option value="">全部</option><option value="pending">待確認</option><option value="confirmed">已確認</option></select></label>
 <label className="field">啟用<select name="active" defaultValue={p.active||""}><option value="">全部</option><option value="yes">啟用</option><option value="no">停用</option></select></label>
 <label className="field">關鍵字<input name="q" defaultValue={p.q||""} placeholder="村里、來源學校"/></label></div><div className="admin-actions"><button className="button" type="submit">查詢</button><Link className="button ghost" href="/admin/school-districts">清除</Link></div></form>
 <p className="muted">共 {count??0} 筆規則；第 {page} 頁。共同學區可包含多所學校。</p>
 <div className="table-wrap"><table><thead><tr><th>地區</th><th>學制／類型</th><th>學校</th><th>鄰別／條件</th><th>狀態</th><th>操作</th></tr></thead><tbody>{(data as Rule[]|null||[]).map(r=><tr key={r.id}><td>{r.town||"全縣"}<br/>{r.village||"—"}</td><td>{levelLabels[r.level]}<br/>{kindLabels[r.rule_kind]}</td><td>{r.school_names.join("、")}</td><td>{neighborLabels[r.neighbor_mode]} {r.neighbor_numbers.join("、")}<br/><small>{r.address_condition}</small></td><td>{r.review_status==="confirmed"?"已確認":"待確認"}<br/>{r.active?"啟用":"停用"}</td><td><Link className="button ghost" href={"/admin/school-districts/"+r.id}>{canEdit?"編輯":"檢視"}</Link></td></tr>)}</tbody></table></div>
 <div className="admin-actions">{page>1&&<Link className="button ghost" href={href(page-1)}>上一頁</Link>}{(count||0)>page*40&&<Link className="button ghost" href={href(page+1)}>下一頁</Link>}</div>
 </div></main>;
}
