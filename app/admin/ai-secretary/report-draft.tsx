"use client";
import {useState} from "react";
export default function ReportDraft({initial}:{initial:string}){
 const [text,setText]=useState(initial); const [message,setMessage]=useState("");
 return <div className="field full"><label htmlFor="secretary-owner-draft">回報文字草稿（確認後自行傳給屋主／地主）</label><textarea id="secretary-owner-draft" className="textarea" rows={12} value={text} onChange={e=>{setText(e.target.value);setMessage("");}}/><p className="muted">未取得的資訊以【請補充】提示；不會自動將內部客戶紀錄或底價傳給對方。</p><div className="actions"><button type="button" className="button" disabled={!text.trim()||text.includes("【")} onClick={async()=>{try{await navigator.clipboard.writeText(text);setMessage("已複製，請至 LINE 核對收件人後再傳送。");}catch{setMessage("無法自動複製，請手動選取文字。");}}}>複製回報文字</button><button className="button ghost" type="button" onClick={()=>{setText(initial);setMessage("");}}>還原草稿</button></div>{message?<p role="status" className="notice">{message}</p>:null}</div>;
}
