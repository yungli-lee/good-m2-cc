# Security Checklist

本文件是安全缺口的主要追蹤處。架構請看 [ARCHITECTURE.md](ARCHITECTURE.md)；上線判斷請看 [GO_LIVE_CHECKLIST.md](GO_LIVE_CHECKLIST.md)。

## P0 — 資安為網站第一要務（2027-01-02）

資安優先於功能開發、行銷曝光、便利性及上線速度。未經驗證的重大風險不得上線；已確認的重大漏洞立即停止新增暴露、優先修補並驗證。不得以隱藏前端欄位代替後端存取控制。

### 上架及部署的必要安全門檻

- 最小權限：公開讀取採欄位白名單；預設禁止所有新增、未分類欄位公開。完整地址、屋主個資、委託底價、契約、帶看、客戶資料、後台紀錄僅限獲授權的角色與業務目的。
- 每次上架：核對地址公開粒度、文案與所有照片／影片（門牌、車牌、文件、個資、浮水印及可定位的中繼資料），確保真實屋況與示意圖明確區別。
- 每次部署：檢驗匿名、一般登入、授權後台及服務帳號的實際資料庫/API/儲存權限；拒絕測試與正常功能測試均須通過，包含草稿、已下架及已刪除資料的隔離。新增或變更欄位、查詢、RPC、搜尋、匯出與媒體都必須重新驗證。
- 不在程式碼、公開網頁、前端 bundle、Git 歷史、日誌或測試資料中放置密鑰、私人聯絡資料或不必要的敏感資料。
- 正式環境變更先於測試環境驗證，備妥可回復方案；正式部署後重做權限及重要功能驗收。不得為了功能恢復而重新放寬未授權讀取。
- 任何重大未解決風險阻擋該次相關部署或發布；只有安全驗收完成才可解除。現有重大漏洞應優先立即控制風險，而非等下次部署。

### 日常資安工作與事件處理

- 定期檢查平台安全警示、角色及權限、異常存取紀錄、依賴套件與機密管理；每週彙整需處理的項目及驗證結果。
- 定期驗證備份、還原與事件通報流程；歷史調查區別「可能存取」與「已確認外洩」，不作無證據結論。
- 安全事件：保留證據、控制風險、確認影響範圍、修正、測試、記錄、追蹤必要通報與改善。資安記錄不得公開敏感資料。
- 每個安全項目使用狀態：待查、已確認、處置中、待驗收、已驗收。保留責任、下一步、驗收證據及日期，避免將未測試項目標示為安全。

### 既有清單的使用方式

以下為歷史實作與檢查項目，可能隨版本變更；上線前須依現況重驗，不能以舊標記替代當次安全證據。

## Already Implemented

- Supabase Auth 用於後台登入。
- 後台 route 與 admin API 已建立登入與角色檢查方向。
- Supabase migration 已啟用核心資料表 RLS。
- Public properties 原則上只讀取 published 且未刪除資料。
- Storage bucket `property-media` 限圖片類型與 5MB 規格。
- Honeypot 欄位流程已出現在 public inquiries API。
- Blocklist 資料表已建立，public inquiries API 有檢查流程。
- Audit log 資料表與 helper 已建立，部分物件與媒體操作有寫入。
- Property timeline 資料表已建立 RLS：owner/admin/editor 可讀取與新增，owner/admin 可編輯與刪除，viewer 與前台不可讀取。
- `next.config.ts` 已設定部分安全 header：`X-Frame-Options`、`X-Content-Type-Options`、`Referrer-Policy`、`Permissions-Policy`。

## Partially Implemented

- Turnstile Production：API 有驗證入口，但 production secret 與端到端行為需重新驗收。
- Rate Limit：`rate_limit_events` 表存在，但公開表單的完整限制流程需補齊。
- Blocklist：server-side 檢查存在，但後台管理介面未完成。
- Audit Log：資料寫入存在，但 `/admin/audit-logs` 未完成。
- Forms：首頁服務表單 Phase 1 已改送 `/api/public/inquiries`，但仍需 preview/prod 端到端驗證與通知信整合。
- CSP：尚未完整 production 化。
- HSTS：尚未完整 production 化。
- 404：Next 預設可處理，但自訂品牌 404 尚未建立。

## Not Yet

- Image Metadata Strip。
- Image Compression。
- MP4 安全上傳與掃描策略。
- Sitemap。
- `robots.txt`。
- `/admin/blocklist`。
- `/admin/audit-logs`。
- 完整 backup restore drill。
- 完整 incident response runbook 驗證。

## Production MUST

上線前必須完成：

- CSP production policy。
- HSTS production policy。
- Turnstile production key/secret 端到端驗證。
- Server-side rate limit。
- Honeypot 與 blocklist production 驗證。
- 首頁與所有公開表單統一送到安全 API，並完成 preview/prod 送出驗證。
- RLS policy 實測。
- Storage bucket policy 實測。
- Service role key 不出現在 client bundle、Wrangler public vars 或 repo。
- 表單通知信防 header injection。
- 錯誤訊息不暴露 secret。
- Backup strategy 與 rollback SOP。
- Sitemap、robots.txt、404。
