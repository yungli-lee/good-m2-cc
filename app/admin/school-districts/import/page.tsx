import Link from "next/link";
import { requireRole } from "@/lib/auth";
import ImportForm from "./import-form";
export const runtime="edge";
export default async function Page({searchParams}:{searchParams:Promise<{error?:string}>}){
 await requireRole(["admin","owner"]);
 const {error}=await searchParams;
 return <main className="section"><div className="container"><div className="admin-page-header"><div><h1>批次匯入學區</h1><p className="muted">使用官方 PDF 經擷取工具產生的結構化 JSON。現有規則不會被覆寫。</p></div><Link className="button ghost" href="/admin/school-districts">返回學區管理</Link></div>{error&&<div className="notice">{error==="invalid"?"資料欄位、來源編號或檔案格式不符。":"匯入失敗，未儲存。"}</div>}<ImportForm/></div></main>;
}
