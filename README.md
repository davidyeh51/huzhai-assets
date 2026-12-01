# 呼宅資產管理

家庭收支與資產的單一資料源。這個 repo 只放網頁程式（GitHub Pages 外殼）；交易資料存在 Supabase，
必須 **Google 帳號登入（白名單）＋個人金鑰解鎖** 才讀得到。

## 分頁
| 分頁 | 內容 |
|---|---|
| 報表 | 月份 KPI（支出／收入／結餘／儲蓄率）、每日收支趨勢、分析比例圖（類別／子類別／帳戶／專案／商家） |
| 明細 | 逐筆明細，可依月份、類型、帳戶、專案、關鍵字篩選 |
| 檢核 | 顧問報告式檢核：結論先行 → SCR 執行摘要 → MECE 議題樹 → 收支趨勢 → 支出結構 → 二八法則 → 資料檢核 → 有日期的下一步 |
| 匯入（owner） | 上傳 AndroMoney 明細 CSV，以記錄 id upsert |
| 成員管理（owner） | Google 帳號白名單、停用、重設金鑰 |

## 權限設計
- 第一道門：Supabase Auth 的 Google 登入（PKCE），或擁有者在「成員管理」建立的帳號型成員（帳號＋金鑰，不需 Google；家人建議用這個）。
- 帳號型成員由 edge function `am-account-admin` 建立／重設（呼叫者必須是已用金鑰解鎖的擁有者）；初始金鑰首次登入強制更換，金鑰同時是登入密碼。
- 第二道門：個人金鑰（bcrypt 雜湊），以 `am_unlock()` 綁定本次登入的 session。
- 金鑰滿 60 天，`am_access_ok()` 回傳 false，RLS 擋下所有資料，直到更換金鑰。
- 連錯 5 次鎖 15 分鐘。登出時撤銷該 session 的解鎖。

## 一次性設定：Google 登入
1. Google Cloud Console → API 和服務 → 憑證 → 建立 OAuth 用戶端 ID（網頁應用程式）。
   - 已授權的 JavaScript 來源：`https://davidyeh51.github.io`
   - 已授權的重新導向 URI：`https://cowljafosekwvxithwjd.supabase.co/auth/v1/callback`
2. Supabase Dashboard → Authentication → Sign In / Providers → Google：開啟，貼上 Client ID 與 Client Secret。
3. Supabase Dashboard → Authentication → URL Configuration → Redirect URLs 加入
   `https://davidyeh51.github.io/huzhai-assets/`。

## 本機預覽
```
python -I dev/build_preview.py <AndroMoney CSV 路徑>
```
再用瀏覽器開 `dev/preview.html`（跳過登入，資料來自本機 CSV；該檔不進 repo）。
