# 小羊 LINE 互動
沿用現有簽章驗證與環境隔離 Webhook，只有 SECRETARY_LINE_INBOX_ENABLED=true 才收私人訊息；正式/Preview 仍須綁定、token、Webhook 驗證。僅 1:1 私聊且 LINE ID 唯一綁定活躍後台操作者；不讀群組、不使用舊的預設備援收件者。
- 收文字、網址（原文保存，網址不會自動開啟或爬取）、照片（JPEG/PNG）、檔案（單筆 10MB，下載為附件）、檔名。先原子保存 inbox/metadata，LINE message ID 去重，內容下載失敗才重試或標記未取得。私人 Storage bucket 限本人讀，不會上傳到前台物件媒體。
- LINE reply 只確認已接收並附安全後台入口，不等於完成 AI 辨識。AI 分流仍由本人在後台確認。附件圖片或文件的 OCR／深度辨識尚未實作。長文字完整保存（最多 5000 字），既有 AI 整理可能需分段。
- 後台可主動按「傳文字／連結」、「傳下載連結」、「傳圖」回自己唯一綁定 LINE；一般檔案以需登入下載連結傳回，不提供公開檔案。原生圖片僅 JPEG/PNG <=1MB，使用短效 5 分鐘簽名 URL 供 LINE 取圖（LINE 可能快取圖片）；其他圖片用安全下載連結。正式不預設開啟。
- 上線前驗證：簽章錯誤、群組未記錄、未綁定與重複綁定拒絕、同 message ID 不重複，圖片檔案實際下載權限、LINE 發送接受/手機送達，以及兩環境隔離。P1 無自動提醒排程變更。
官方文件：https://developers.line.biz/en/docs/messaging-api/receiving-messages/ 和 https://developers.line.biz/en/reference/messaging-api/

測試資料庫 migration 20270101052254 已套用；SQL 交易內測試同一 message ID 去重、跨帳號不可重新指派、RLS 本人可讀／他人不可讀、匿名與 RPC 權限、私人 bucket，測試後 rollback。正式環境未套用，未送出實際 LINE。

## 小羊命名及即時查詢（2027-01-01）
私聊唯一綁定本人後可用全句精確指令：`小羊`、`小羊 今日行程`、`小羊 待辦`、`小羊 回報`。只回本人工作/私人待辦的計數及登入後台連結，不回傳客戶姓名、地址、備註；回報計數只涵蓋已分派且到期的任務，完整回報清單在後台。不把一般口述當成查詢，不將查詢指令新增到收件匣。既有啟用旗標未變；LINE 官方帳號顯示名稱須由 LINE 管理端另行設定。自動 08:00 及提前通知尚未上線。
