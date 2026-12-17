"use client";
import {useEffect,useState} from "react";
import {importOfficialXls,type ImportedOfficialRow} from "@/lib/real-price/official-xls-import";
const VERSION="V1.5 2026-11-08";
const standards=[
["資料及數量","本報告依『內政部不動產交易實價查詢服務網』https://lvr.land.moi.gov.tw/ 匯出Excel原始順序，採前{LIMIT}筆，不額外刪選或調整排序。"],
["查詢範圍與期間","查詢種類、期間與匯出時間，依本報告首頁『官方查詢條件』所示。"],
["不同物件不能直接類比","透天、大樓、華廈、預售及土地的單價基礎不同；屋齡、臨路、土地條件及生活圈不同亦可能使價格不可直接相比。"],
["官方備註","完整揭露原始備註；親友、持分、未登記建物、增建、法拍、協議價購與解約等特殊條件，可能影響價格代表性。"],
["欄位與限制","樓高為總樓層數；地坪、建坪與格局取自官方Excel及相關工作表。缺資料時標示未提供。本報告提供歷史成交資訊，並非正式不動產估價或不動產說明書。"]
] as const;
const base={padding:"9px",border:"1px solid #cbd5e1",borderRadius:6,width:"100%",boxSizing:"border-box" as const};
const label=(name:string,control:React.ReactNode)=><label style={{fontSize:13,fontWeight:600}}>{name}<div style={{marginTop:5}}>{control}</div></label>;
function docTitle(doc:Document,subject:string){
  // Setting textContent keeps user-provided case titles from becoming HTML.
  doc.title="不動產成交行情參考報告｜"+subject.trim();
}
export default function RealPriceReportBuilder(){
 const [items,setItems]=useState<ImportedOfficialRow[]>([]);
 const [fileName,setFileName]=useState(""),[total,setTotal]=useState(0),[invalidIndexes,setInvalidIndexes]=useState<number[]>([]);
 const [limitPreset,setLimitPreset]=useState("10");
 const [customLimit,setCustomLimit]=useState("30");
 const customCount=/^[1-9]\d*$/.test(customLimit)?Number(customLimit):0;
 const validCustom=Number.isSafeInteger(customCount)&&customCount<=10000;
 const allSelected=limitPreset==="all";
 const requestedCount=limitPreset==="custom"?(validCustom?customCount:0):Number(limitPreset);
 const limit=allSelected?total:Math.min(total,requestedCount);
 const [error,setError]=useState(""),[loading,setLoading]=useState(false);
 const [subject,setSubject]=useState(""),[area,setArea]=useState("本件為中心半徑2.5公里"),[description,setDescription]=useState("");
 const [officialType,setOfficialType]=useState(""),[officialPeriod,setOfficialPeriod]=useState(""),[exportedAt,setExportedAt]=useState(""),[sourceHeading,setSourceHeading]=useState("");
 const [reportNo,setReportNo]=useState(""),[analyst,setAnalyst]=useState(""),[date,setDate]=useState("");
 useEffect(()=>{
   // Client local calendar date, not UTC and not a fixed deployment date.
   const now=new Date();
   const localToday=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
   setDate(current=>current||localToday);
 },[]);
 const invalid=invalidIndexes.filter(i=>i<=limit).length;
 const selectedItems=items.filter(item=>item.id<=limit);
 const selectionSummary=allSelected?"全部匯入，共"+total+"筆":"取前"+limit+"筆";
 const canPrint=!!(limit>0&&selectedItems.length&&!invalid&&subject.trim());

 function printReport() {
   if (!canPrint) {setError("請確認成交資料筆數為1至10000的正整數、已上傳官方 Excel 並輸入案名；如有資料解析異常，請先確認來源。");return;}
   setError("");
   const source=document.querySelector<HTMLElement>(".rp-bulk .paper");
   if (!source) return;
   const popup=window.open("","_blank");
   if (!popup) {setError("瀏覽器阻擋列印視窗，請允許彈出式視窗。");return;}
   const css=[
     "@page{size:A4 portrait;margin:12mm}",
     ".print-actions{padding:12px;text-align:center}.print-actions button{background:#173b55;color:white;padding:10px 20px;border:0;border-radius:6px;cursor:pointer}",
     "@media print{.print-actions{display:none!important}}",
     "html,body{margin:0;padding:0;background:white;color:#183449;font-family:Arial,'Noto Sans TC','Microsoft JhengHei',sans-serif;font-size:11px;line-height:1.5}",
     ".a4-sheet{width:186mm;height:273mm;box-sizing:border-box;position:relative;overflow:hidden;break-after:page;page-break-after:always}",
     ".a4-sheet:last-child{break-after:auto;page-break-after:auto}",
     ".a4-content{width:100%;box-sizing:border-box}",
     "h2{font-size:19px;margin:0 0 10px}h3{font-size:14px;margin:10px 0 7px}p{font-size:11px;margin:7px 0;line-height:1.5}",
     "table{border-collapse:collapse;table-layout:fixed;width:100%}",
     "th,td{border:1px solid #bfced8;padding:6px;vertical-align:top;text-align:left;font-size:10.5px;line-height:1.5;overflow-wrap:anywhere}",
     "th{background:#edf3f7}thead{display:table-header-group}tr{break-inside:avoid}",
     ".muted{font-size:10px;color:#536e80}",
     ".report-source{background:#f1f5f8;border-left:3px solid #ad965c;padding:9px 12px;margin:10px 0;font-size:11px;line-height:1.6}",
     ".report-source .muted{font-size:10px}",
     ".standard{border-bottom:1px solid #d5dee5;padding:8px 0;break-inside:avoid}",
     ".signature{border:1px solid #aebec9;padding:12px;margin-top:16px;break-inside:avoid}",
     ".signature p{margin:15px 0;line-height:2}.signature p.muted{margin:10px 0 0;line-height:1.6}",
     ".page-footer{position:absolute;bottom:0;right:2px;color:#536e80;font-size:10px;background:white}",
     "@media screen{body{background:#e7edf1;padding:16px}.a4-sheet{background:white;margin:0 auto 18px;box-shadow:0 2px 12px #0002}}",
     "@media print{body{background:white;padding:0}.a4-sheet{margin:0!important;box-shadow:none!important}.page-footer{color:#536e80}}"
   ].join("\n");
   popup.document.open();
   popup.document.write("<!doctype html><html lang='zh-Hant'><head><meta charset='utf-8'><title>成交行情報告</title><style>"+css+"</style></head><body><div class='print-actions'><button type='button' onclick='window.print()'>列印／另存 PDF</button></div></body></html>");
   docTitle(popup.document,subject);
   popup.document.close();
   const doc=popup.document;
   const srcTable=source.querySelector("table");
   const srcStandards=source.querySelector(".report-standards");
   if (!srcTable || !srcStandards) {popup.close();setError("無法找到報告表格或簽收頁。");return;}
   const topNodes=Array.from(source.children).filter(n=>n!==srcTable && n!==srcStandards && n!==srcTable.nextElementSibling);
   const rows=Array.from(srcTable.querySelectorAll("tbody tr")).slice(0,selectedItems.length);
   const sheets:HTMLElement[]=[];
   const makePage=()=>{
     const page=doc.createElement("section");
     page.className="a4-sheet";
     const inside=doc.createElement("div");inside.className="a4-content";
     page.appendChild(inside);doc.body.appendChild(page);sheets.push(page);
     return {page,inside};
   };
   const within=(page:HTMLElement,inside:HTMLElement)=>{
     // Reserve ~12 mm for the page footer; the page is physically A4 content height.
     return inside.getBoundingClientRect().bottom <= page.getBoundingClientRect().bottom-46;
   };
   const buildTable=()=>{
     const table=doc.createElement("table");
     table.innerHTML=srcTable.querySelector("thead")?.outerHTML||"";
     const body=doc.createElement("tbody");table.appendChild(body);
     return {table,body};
   };
   let current=makePage();
   topNodes.forEach(n=>current.inside.appendChild(n.cloneNode(true)));
   let listing=buildTable();current.inside.appendChild(listing.table);
   let rowCount=0;
   for (const sourceRow of rows){
     const row=sourceRow.cloneNode(true) as HTMLTableRowElement;
     listing.body.appendChild(row);
     if (!within(current.page,current.inside)){
       listing.body.removeChild(row);
       if (rowCount===0){
         popup.close();setError("成交明細單筆內容超過A4頁面容量，請回報該筆備註。");return;
       }
       current=makePage();
       const heading=doc.createElement("h2");
       heading.textContent="官方成交資料（續）";
       current.inside.appendChild(heading);
       listing=buildTable();current.inside.appendChild(listing.table);
       listing.body.appendChild(row);
       if (!within(current.page,current.inside)){
         popup.close();setError("成交明細單筆內容過長，無法安排進A4頁面。");return;
       }
       rowCount=0;
     }
     rowCount++;
   }
   // Place explanatory standards and the ONE buyer/seller checkbox signature
   // after the table, with their own stable page boundary.
   const note=srcTable.nextElementSibling;
   if (note && note.tagName==="P") {
     const copy=note.cloneNode(true);
     current.inside.appendChild(copy);
     if (!within(current.page,current.inside)) {
       current.inside.removeChild(copy);
       current=makePage();
       current.inside.appendChild(copy);
     }
   }
   current=makePage();
   current.inside.appendChild(srcStandards.cloneNode(true));
   if (!within(current.page,current.inside)){
     popup.close();setError("簽收說明超過一頁A4，請調整文字。");return;
   }
   sheets.forEach((page,i)=>{
     const footer=doc.createElement("div");
     footer.className="page-footer";
     footer.textContent="第"+(i+1)+"頁／共"+sheets.length+"頁";
     page.appendChild(footer);
   });
   popup.focus();
   // Keep a manual print control for browsers that suppress automatic printing.
   void doc.fonts.ready.then(()=>{popup.focus();popup.print();}).catch(()=>{popup.focus();});

 }
 async function onFile(file:File|undefined){
   if(!file)return;
   const extensionStart=file.name.lastIndexOf(".");
   setSubject(extensionStart>0 ? file.name.slice(0,extensionStart) : file.name);
   setLoading(true);setItems([]);setFileName("");setTotal(0);setError("");setInvalidIndexes([]);setOfficialType("");setOfficialPeriod("");setExportedAt("");setSourceHeading("");
   try{const r=await importOfficialXls(file);setItems(r.rows);setFileName(r.filename);setTotal(r.totalInSource);setInvalidIndexes(r.skippedIndexes);
     setOfficialType(r.officialType||"");setOfficialPeriod(r.officialPeriod||"");setExportedAt(r.exportedAt||"");setSourceHeading(r.sourceHeading);
   }catch(e){setError(e instanceof Error?e.message:"Excel無法解析");}
   finally{setLoading(false);}
 }
 return <main className="rp-bulk" style={{maxWidth:1160,margin:"0 auto",padding:20}}>
 <style>{'.rp-bulk .panel{background:white;padding:20px;margin-bottom:16px;border:1px solid #d4dee5;border-radius:10px}.rp-bulk .fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:13px}.rp-bulk .paper{background:white;color:#183449;width:210mm;box-sizing:border-box;padding:13mm;margin:16px auto;box-shadow:0 3px 16px #0002;font-family:Arial,"Noto Sans TC",sans-serif;overflow-wrap:anywhere}.rp-bulk .paper h2{font-size:19px;margin:0 0 10px}.rp-bulk .paper p,.rp-bulk .paper td,.rp-bulk .paper th{font-size:10.5px;line-height:1.6}.rp-bulk .paper table{width:100%;border-collapse:collapse}.rp-bulk .paper td,.rp-bulk .paper th{border:1px solid #c6d5de;padding:7px;text-align:left;vertical-align:top}.rp-bulk .paper th{background:#eef4f7}.rp-bulk .paper thead{display:table-header-group}.rp-bulk .paper tbody{display:table-row-group}.rp-bulk .muted{font-size:10px;color:#536e80}.rp-bulk .standard{border-bottom:1px solid #d5dee5;padding:10px 0}.rp-bulk .source-meta,.rp-bulk .report-source{background:#f1f5f8;padding:9px 12px;border-left:3px solid #ad965c;margin:10px 0}.rp-bulk .source-meta p{margin:5px 0;font-size:13px}.rp-bulk .report-source{font-size:11px;line-height:1.7}.rp-bulk .signature{border:1px solid #aebec9;padding:14px;margin-top:24px}.rp-bulk .signature p{margin:15px 0;line-height:2}.rp-bulk .signature p.muted{margin:10px 0 0;line-height:1.6}@page{size:A4 portrait;margin:12mm}@media(max-width:800px){.rp-bulk .paper{width:100%;padding:15px}}@media print{body *{visibility:hidden!important}.rp-bulk,.rp-bulk .paper,.rp-bulk .paper *{visibility:visible!important}.rp-bulk{max-width:none!important;margin:0!important;padding:0!important}.rp-bulk .panel,.rp-bulk .intro{display:none!important}.rp-bulk{position:absolute!important;top:0!important;left:0!important;width:100%!important;box-sizing:border-box!important}.rp-bulk .paper{width:100%!important;min-height:0!important;height:auto!important;margin:0!important;padding:0!important;box-shadow:none!important;break-after:auto!important;page-break-after:auto!important}.rp-bulk .paper thead{display:table-header-group}.rp-bulk .paper tr{break-inside:avoid;page-break-inside:avoid}.rp-bulk .paper thead{display:table-header-group}.rp-bulk .report-source{print-color-adjust:exact;-webkit-print-color-adjust:exact}.rp-bulk .paper tr,.rp-bulk .standard,.rp-bulk .signature{break-inside:avoid;page-break-inside:avoid}}'}</style>
 <div className="intro"><h1>實價登錄成交行情報告</h1><p>內政部Excel上傳後，預設依官方檔案原順序取前10筆，亦可選5／15／20筆、自行輸入筆數或「全部匯入」，不再二次篩選。僅輸出一份連續報告，明細自動接續排版。末尾只留一組簽名欄，簽收人於紙本勾選買方或賣方身分。</p></div>
 <section className="panel"><h2>一、上傳內政部官方 Excel</h2>
   <input type="file" accept=".xls,application/vnd.ms-excel" disabled={loading} onChange={e=>{void onFile(e.currentTarget.files?.[0]);e.currentTarget.value="";}}/>
   <p>{loading?"解析中…":fileName?"已匯入："+fileName+"；官方總"+total+"筆；"+selectionSummary+"。":"請上傳內政部網站下載的 .xls 檔案。"}</p>
   {(error||invalid>0)?<p style={{color:"#9a3412",fontWeight:700}}>{error||"所選範圍有 "+invalid+" 筆無法解析的交易，請核對原始檔案。"}</p>:null}
 </section>
 <section className="panel">
 <h2>二、報告筆數與基本資料</h2>
 <label style={{display:"block",marginBottom:14,fontWeight:600}}>成交資料筆數（依內政部 Excel 原順序）
 <div style={{display:"flex",flexWrap:"wrap",gap:10,alignItems:"center",marginTop:6}}>
 <select aria-label="成交資料筆數" value={limitPreset} onChange={e=>{setLimitPreset(e.target.value);setError("");}} style={{...base,maxWidth:200}}>
  <option value="5">5筆</option><option value="10">10筆（預設）</option><option value="15">15筆</option><option value="20">20筆</option><option value="custom">自行輸入筆數</option><option value="all">全部匯入</option>
 </select>
 {limitPreset==="custom"?<input aria-label="自訂成交資料筆數" type="number" min="1" max="10000" step="1" inputMode="numeric" value={customLimit} onChange={e=>{setCustomLimit(e.target.value);setError("");}} style={{...base,maxWidth:150}}/>:null}
 </div>
 {limitPreset==="custom"&&!validCustom?<span style={{color:"#9a3412",fontSize:12}}>請輸入1至10000的正整數筆數。</span>:null}
 </label>
 <div className="fields">
 {label("案名／比較標的",<input style={base} value={subject} onChange={e=>setSubject(e.target.value)}/>)}
 {label("地圖圈選區域／生活圈（必填）",<input style={base} placeholder="例如：鹿港舊市區、鹿和路以西" value={area} onChange={e=>setArea(e.target.value)}/>)}
 {label("報告編號",<input style={base} value={reportNo} onChange={e=>setReportNo(e.target.value)}/>)}
 {label("經紀人／製作人",<input style={base} value={analyst} onChange={e=>setAnalyst(e.target.value)}/>)}
 {label("製作日期",<input type="date" style={base} value={date} onChange={e=>setDate(e.target.value)}/>)}
 </div>
 <div className="source-meta"><b>內政部官方查詢條件（自Excel頁首讀取）</b><p>交易種類：{officialType||"無法由檔案辨識，請核對原件"}　成交期間：{officialPeriod||"無法由檔案辨識，請核對原件"}</p><p>資料匯出時間：{exportedAt||"未記載／未辨識"}</p></div>
 <p>{label("其他查詢條件補充（選填）",<textarea style={{...base,minHeight:55}} value={description} onChange={e=>setDescription(e.target.value)}/>)}</p>
 <p>報告最後保留「□ 買方　□ 賣方」供簽收人於紙本勾選；不須在後台預先選擇交付身分。</p>
 <button type="button" disabled={loading||!canPrint} onClick={printReport} style={{background:"#173b55",color:"white",border:0,borderRadius:7,padding:"11px 17px",cursor:"pointer"}}>列印一份報告／另存PDF（依內容自動分頁）</button>
 <p style={{fontSize:12,color:"#536e80"}}>所有成交明細連續排版，瀏覽器依A4版面自動換頁，盡量填滿每頁；可自行輸入最多10000筆（仍以官方 Excel 原始筆數為限）。所選前段資料有無法解析的紀錄時禁止輸出。</p>
 </section>
 {selectedItems.length>0&&<article className="paper" aria-label="不動產成交行情報告">
    <div style={{display:"flex",justifyContent:"space-between",gap:8}}>
      <h2>不動產成交行情參考報告</h2>
      
    </div>
    <div style={{height:4,background:"#b59a66"}}/>
    <p><b>標的：</b>{subject||"未填"}　<b>地圖圈選範圍/生活圈：</b>{area||"未填"}</p>
    <p><b>報告：</b>{reportNo||"未填"}　<b>日期：</b>{date}　<b>製作：</b>{analyst||"未填"}</p>
    <div className="report-source"><strong>官方查詢條件</strong><div>交易種類：{officialType||"原檔未辨識"}　｜　成交期間：{officialPeriod||"原檔未辨識"}</div><div>查詢區域／生活圈：{area||"未填"}　｜　資料匯出時間：{exportedAt||"未提供"}</div><div className="muted">檔案：{fileName}；原始{total}筆；{selectionSummary}。{description}</div></div>
    <h3>官方成交資料（共{selectedItems.length}筆，依原始順序）</h3>
    <table><thead><tr>
      <th style={{width:"6%",textAlign:"center"}}>序號</th>
      <th style={{width:"33%"}}>日期／型態／地點<br/>土地分區或編定</th>
      <th style={{width:"20%"}}>{selectedItems.every(r=>r.isLandOnly)?"土地面積":"面積／樓層／屋齡／格局"}</th>
      <th style={{width:"15%"}}>{selectedItems.every(r=>r.isLandOnly)?"總價／單價":"總價／社區簡稱"}</th>
      <th style={{width:"26%"}}>{selectedItems.some(r=>r.parking.length)?"官方備註／車位":"官方備註"}</th>
    </tr></thead>
    <tbody>{selectedItems.map((r,i)=><tr key={r.sourceId}>
      <td style={{textAlign:"center",fontWeight:600}}>{i+1}</td>
      <td>{r.date}　{r.kind}<div>{r.area}</div>
        {r.zones.map(zone=><div key={zone} style={{color:"#06675f"}}>{zone}</div>)}
      </td>
      <td>
        {r.isLandOnly
          ? <div className="muted">地坪：{r.landPing==null?"未提供":r.landPing+"坪"}</div>
          : <><div className="muted">樓別／樓高：{r.floorCount||"未提供"}　屋齡：{r.buildingAge==null?"未提供":r.buildingAge+"年"}</div>
            <div className="muted">地坪：{r.landPing==null?"未提供":r.landPing+"坪"}　建坪：{r.buildingPing==null?"未提供":r.buildingPing+"坪"}</div><div className="muted">格局：{r.layout||"未提供"}</div></>}
      </td>
      <td>{r.price}萬元{r.community&&<div>{r.community}</div>}{r.isLandOnly?<div className="muted">{r.unitPriceWanPing==null?"單價：未提供":(r.unitPriceSource==="calculated"?"試算單價：":"單價：")+r.unitPriceWanPing+"萬元/坪"}</div>:null}</td>
      <td>{r.note&&<div style={{whiteSpace:"pre-wrap"}}>{r.note}</div>}
        {r.parking.map((space,k)=><div key={k} style={{color:"#06675f"}}>車位{r.parking.length>1?k+1:""}　{space}</div>)}
      </td>
    </tr>)}</tbody></table>
    <p className="muted">本表為內政部官方匯出資料原順序，未再作同質性篩選。不同產品或特殊交易不一定可直接類比。</p>
    <section className="report-standards">
      <h2>成交資料選取標準暨簽收紀錄</h2>
      <p className="muted">報告編號：{reportNo||"未填"}｜選案標準：{VERSION}｜官方種類：{officialType||"未辨識"}｜期間：{officialPeriod||"未辨識"}｜圈選區域：{area||"未填"}</p>
      {standards.map(([heading,body],i)=><div className="standard" key={heading}><h3>{i+1}、{heading}</h3><p>{i===0&&allSelected?"本報告依內政部不動產交易實價查詢服務網（https://lvr.land.moi.gov.tw/）匯出 Excel 原始順序，列出全部 "+total+" 筆交易。":body.replace("{LIMIT}",String(limit))}</p></div>)}
      <div className="signature">
        <strong>成交行情資料交付與簽收</strong>
        <p>簽收者身分：□ 買方　□ 賣方</p>
        <p>本人確認已收到本報告及相關說明；簽收僅證明收件，不代表同意所列價格。</p>
        <p>簽名：________________________________　交付日期：________________</p>
        <p>交付人：________________________　交付方式：________________</p>
        <p className="muted">本報告一式兩份簽名後，簽收人及不動產經紀公司各自留存相同版本。</p>
      </div>
    </section>
  </article>}
 </main>;
}
