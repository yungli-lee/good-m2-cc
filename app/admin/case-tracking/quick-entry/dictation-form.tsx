"use client";
import { useState } from "react";
import Link from "next/link";
import { dictationTypes,manualDraft,matchCaseHint,validateDraft,draftNotes } from "@/lib/case-tracking-dictation";
import type { CaseOption,EditableDraft,ParsedDraft } from "@/lib/case-tracking-dictation";
export default function DictationForm({options,today,initial,initialText=""}:{options:CaseOption[];today:string;initial?:CaseOption;initialText?:string}){
 const [text,setText]=useState(initialText);const [entries,setEntries]=useState<EditableDraft[]>([]);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const [saved,setSaved]=useState(false);
 function editable(d:ParsedDraft,allowInitial=false):EditableDraft{
 return {...d,id:crypto.randomUUID(),nextId:crypto.randomUUID(),propertyId:matchCaseHint(d.propertyHint,options,"property")||(allowInitial&&!d.propertyHint&&!d.personHint&&initial?.kind==="property"?initial.id:""),personId:matchCaseHint(d.personHint,options,"person")||(allowInitial&&!d.propertyHint&&!d.personHint&&initial?.kind==="person"?initial.id:""),createNext:false};
 }
 function update(i:number,patch:Partial<EditableDraft>){setEntries(old=>old.map((d,n)=>n===i?{...d,...patch}:d));}
 async function parse(){
 if(!text.trim())return;setBusy(true);setMessage("");setEntries([]);setSaved(false);
 try{const r=await fetch("/api/admin/case-tracking/parse",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({text})});const data=await r.json();if(!r.ok)throw Error(data.error||"辨識失敗");
 setEntries((data.entries as ParsedDraft[]).map(d=>editable(d,data.entries.length===1)));setMessage("辨識完成，請逐筆確認案件、事件是否已發生及日期。");
 }catch{setEntries([editable(manualDraft(text.trim()),true)]);setMessage("AI 暫時無法可靠辨識，原文已保留；可手動選欄位、或分段重試。");}finally{setBusy(false);}
 }
 async function save(){
 if(busy||saved)return;const index=entries.findIndex(d=>!!validateDraft(d,today));if(index>=0){setMessage("第 "+(index+1)+" 筆："+validateDraft(entries[index],today));return;}
 setBusy(true);setMessage("");
 try{const r=await fetch("/api/admin/case-tracking/save",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({confirmed:true,entries})});const data=await r.json();if(!r.ok)throw Error(data.error||"儲存失敗");
 setSaved(true);setMessage("已儲存 "+data.count+" 筆紀錄，另建 "+data.tasks+" 筆待辦。");
 }catch(e){setMessage(e instanceof Error?e.message:"儲存未確認成功，請先查閱案件紀錄。");}finally{setBusy(false);}
 }
 const optionsFor=(kind:CaseOption["kind"])=>options.filter(x=>x.kind===kind).sort((a,b)=>a.label.localeCompare(b.label,"zh-TW"));
 return <div>
 <section className="card" style={{marginBottom:16}}><div className="card-body">
 <label className="field">口述轉文字<textarea className="textarea" rows={6} maxLength={1500} value={text} disabled={busy} onChange={e=>{setText(e.target.value);setEntries([]);setSaved(false);setMessage("");}} placeholder="使用手機鍵盤的麥克風口述，或貼上已轉成文字的紀錄。例如：今天回報和美嘉鐵透天屋主，屋主希望先維持開價，1月8日再聯絡。"/></label>
 <p className="muted">每次最多 1500 字、4 筆案件；較長請分段。按 AI 辨識才會將這段文字送至既有 AI 服務整理，不傳送後台案件清單。請勿輸入非必要個資。</p>
 {initial?<p>目前案件：{initial.label}（仍可改選）</p>:null}
 <div className="actions"><button className="button" type="button" onClick={parse} disabled={busy||!text.trim()||saved}>{busy?"處理中…":"AI 辨識並填入欄位"}</button><button className="button ghost" type="button" disabled={busy||!text.trim()||saved} onClick={()=>{setEntries([editable(manualDraft(text.trim()),true)]);setMessage("手動整理：請選擇案件、類型、日期。");}}>手動填入</button></div>
 </div></section>
 {message?<p className="notice" role="status">{message}</p>:null}
 {entries.map((d,i)=><section className="card" key={d.id} style={{marginBottom:16}}><div className="card-body"><div className="actions" style={{justifyContent:"space-between"}}><h2>第 {i+1} 筆紀錄</h2><button className="button ghost" type="button" disabled={busy||saved} onClick={()=>setEntries(old=>old.filter(x=>x.id!==d.id))}>移除</button></div>
 <fieldset disabled={busy||saved} className="form-grid" style={{border:0,padding:0}}>
 <label className="field">對應物件 {d.propertyHint?"（辨識："+d.propertyHint+"）":""}<select className="select" value={d.propertyId} onChange={e=>update(i,{propertyId:e.target.value})}><option value="">未選擇／不關聯</option>{optionsFor("property").map(x=><option key={x.id} value={x.id}>{x.label}{x.code?" · "+x.code:""}</option>)}</select></label>
 <label className="field">對應客戶 {d.personHint?"（辨識："+d.personHint+"）":""}<select className="select" value={d.personId} onChange={e=>update(i,{personId:e.target.value})}><option value="">未選擇／不關聯</option>{optionsFor("person").map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
 <label className="field">紀錄類型<select className="select" value={d.type} onChange={e=>update(i,{type:e.target.value as EditableDraft["type"]})}><option value="">請確認</option>{Object.entries(dictationTypes).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 <label className="field">事件狀態<select className="select" value={d.status} onChange={e=>update(i,{status:e.target.value as EditableDraft["status"],createNext:false})}><option value="">請確認</option><option value="completed">已發生／已完成聯繫</option><option value="open">預計／尚未執行待辦</option></select></label>
 <label className="field">{d.status==="open"?"預計日期":"聯繫日期"}<input type="date" className="input" value={d.date} onChange={e=>update(i,{date:e.target.value})}/><button className="button ghost" type="button" onClick={()=>update(i,{date:today})}>今天</button></label>
 <label className="field">聯繫方式<input className="input" value={d.channel} onChange={e=>update(i,{channel:e.target.value})} maxLength={40}/></label>
 <label className="field full">本次內容<textarea className="textarea" rows={3} value={d.content} onChange={e=>update(i,{content:e.target.value})}/></label>
 <label className="field full">客戶反應／結果<textarea className="textarea" rows={2} value={d.outcome} onChange={e=>update(i,{outcome:e.target.value})}/></label>
 <label className="field">後續行動<input className="input" value={d.nextAction} onChange={e=>update(i,{nextAction:e.target.value})}/></label>
 <label className="field">下次跟進日期<input className="input" type="date" value={d.nextDate} onChange={e=>update(i,{nextDate:e.target.value})}/></label>
 {d.status==="completed"&&<label className="field full"><span><input type="checkbox" checked={d.createNext} onChange={e=>update(i,{createNext:e.target.checked})}/> 另建下次跟進待辦（可能依既有設定發送提醒；日期預設上午 9 時）</span></label>}
 <details className="field full"><summary>口述原文（保留於紀錄）</summary><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{d.source}</p></details>
 <p className="muted">{draftNotes(d).length}/2000 字　{validateDraft(d,today)||"欄位已齊，可儲存"}</p>
 </fieldset></div></section>)}
 {entries.length>0&&!saved?<div className="actions"><button className="button" type="button" disabled={busy||entries.some(d=>!!validateDraft(d,today))} onClick={save}>確認並依序儲存 {entries.length} 筆紀錄</button><Link className="button ghost" href="/admin/case-tracking">取消／返回</Link></div>:null}
 {saved?<div className="actions"><Link className="button" href="/admin/case-tracking">前往查閱案件紀錄</Link><Link className="button ghost" href="/admin/ai-secretary/inbox">返回隨手記</Link><button className="button ghost" type="button" onClick={()=>{setText("");setEntries([]);setSaved(false);setMessage("");}}>下一段口述</button></div>:null}
 </div>;
}
