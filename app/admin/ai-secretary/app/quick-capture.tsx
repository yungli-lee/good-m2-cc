"use client";
import {useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {inboxKinds,parseInboxSegments} from "@/lib/secretary-inbox";
import type {InboxSegment} from "@/lib/secretary-inbox";
export default function QuickCapture(){
 const router=useRouter();const [text,setText]=useState("");const [id,setId]=useState("");const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const [segments,setSegments]=useState<InboxSegment[]>([]);const [savedId,setSavedId]=useState("");
 async function send(classify:boolean){
 if(busy||!text.trim())return;const raw=text.trim(),key=id||crypto.randomUUID();setId(key);setBusy(true);setMessage("");setSegments([]);setSavedId("");
 const call=async (operation:string)=>{const response=await fetch("/api/admin/ai-secretary/inbox",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({operation,id:key,text:raw}),cache:"no-store"});const result=await response.json().catch(()=>null);if(!response.ok||!result?.ok)throw Error(result?.error||"操作未確認，請檢查登入或連線。");return result;};
 try{
 await call("capture");setSavedId(key);setText("");setId("");setMessage("原文已保存。");router.refresh();
 if(classify){try{const result=await call("classify");setSegments(parseInboxSegments({segments:result.segments},raw));setMessage("已完成 AI 分流，請選擇片段確認正式入庫。");}
 catch{setMessage("原文已保存；AI 分流暫未完成，可以稍後在收件匣整理。");}}
 }catch(e){setMessage(e instanceof Error?e.message:"儲存未確認，請保留原文重試。");}
 finally{setBusy(false);}
 }
 return <section className="sheep-capture"><label htmlFor="sheep-dictation">隨手記</label><textarea id="sheep-dictation" rows={4} maxLength={1500} placeholder="例如：明天下午三點拜訪屋主，記得星期五回報…" value={text} disabled={busy} onChange={e=>{setText(e.target.value);setId("");setMessage("");setSegments([]);setSavedId("");}}/><p className="sheep-small">可使用手機鍵盤上的 🎙 語音輸入；不需要先分類。</p><div className="sheep-capture-buttons"><button type="button" disabled={busy||!text.trim()} onClick={()=>send(true)}>{busy?"處理中…":"記下並 AI 整理"}</button><button className="sheep-secondary" type="button" disabled={busy||!text.trim()} onClick={()=>send(false)}>只記下來</button></div>{message?<p className="sheep-feedback" role="status">{message}</p>:null}{segments.map((s,i)=><div className="sheep-segment" key={i}><strong>{inboxKinds[s.kind]}</strong><p>{s.text}</p><Link href={s.kind==="case"?"/admin/case-tracking/quick-entry?inbox="+savedId+"&segment="+i:s.kind==="unknown"?"/admin/ai-secretary/inbox":"/admin/ai-secretary/personal?inbox="+savedId+"&segment="+i+(s.kind==="work"?"&category=work":"")}>確認／整理</Link></div>)}{savedId?<Link href="/admin/ai-secretary/inbox" className="sheep-inline">查看私人收件匣</Link>:null}</section>;
}
