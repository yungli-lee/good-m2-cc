# 小羊咩咩 PWA P1
- 專屬入口 /admin/ai-secretary/app，手機/平板簡化版，不移除原後台。正式頭像採粉紅制服、薄荷青背景之已確認圖，公開資產只有頭像與 manifest。
- PWA manifest: /sheep/manifest.webmanifest，start_url /admin/ai-secretary/app，scope /admin/，standalone，192/512 PNG、Apple 180 PNG。iPhone/iPad Safari 加入主畫面、開啟為網頁 App。沿用既有後台登入 session、角色、密碼強制更新及停權檢查；登入 return target 僅允許固定 sheep 識別碼，不接受任意 URL。私人動態頁不快取，無 service worker、無私人資料離線存放。
- 文字或手機鍵盤語音輸入 -> 本人私人收件匣 -> 明確按 AI 整理再呼叫既有辨識 API -> 確認片段導入原有個人／案件表單。原文先保存；AI 失敗不丟失。連線重試使用同 ID 與原文字，僅相同本人原文確認成功，不覆蓋既有內容。網頁後台與 App 使用同一資料，不新增資料庫。
- 首頁查今日/明日私人行程、本人工作/帶看/回報待辦、最近收件匣。計數失敗顯示 —，不可當成 0。本版需連網，檔案上傳與專屬 App 推播未完成；鍵盤聽寫不等於 App 主動錄音。
- 驗證：npm/Next 完整 build、Cloudflare Preview；Safari 安裝、首次登入跳回 App、登出後無法讀取、不同帳號隔離；App 新增後後台查詢，後台新增後 App 重新整理可見。測試登入錯誤、離線、AI 失敗、重試、不同裝置畫面。無實際通知，正式環境保持未變。
