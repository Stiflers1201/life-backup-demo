# 雙世界即時後援系統（暫名 Lumi 露米）— Session 交接與專案現況總覽

> **一句話掌握現在進度（費曼白話版）**：  
> 我們已經把原本單區的雙機原型，正式升級為「**官方品牌形象網站（支援 5 組新品牌名一鍵預覽切換 ＋ 台北 12 區／台中 29 區／高雄 38 區全區點燈集氣）**」，並在雙機互動原型補齊 **1A（+30 分整十延時）**、**2B（遲到逾 15 分鐘買家主導免責轉派／寬限 +10 分）** 與 **三都情境切換**，同時產出 **3C 雙軌訪談腳本與 v2.0 防綁死 SA/SD 契約**。

---

## 一、線上展示與預覽空間（前端預覽鐵律）

> **⚠️ 前端預覽空間規範（已寫入 [AGENTS.md](file:///Users/user/Desktop/AGY/AGENTS.md)）**：  
> 凡產出或修改 HTML／網頁原型要請使用者檢視時，必須先部署至可直接瀏覽渲染畫面的預覽空間（GitHub Pages 線上網址 ＋ 本機 HTTP 預覽伺服器），禁止只提供 `file://` 原始碼連結。

| 預覽入口 | 線上公開網址（GitHub Pages） | 本機即時預覽網址 | 核心內容 |
| :--- | :--- | :--- | :--- |
| **品牌形象官網** | https://stiflers1201.github.io/life-backup-demo/official_site.html | http://127.0.0.1:8765/official_site.html | 頂部 5 組品牌名即時切換列（預設 `Lumi 露米`）、3 張溫暖繪本風插畫、雙世界隔離介紹、**三都 79 區蜂巢點燈排行榜（1B）**、內嵌雙機沙盒與 B2B 合作入口。 |
| **雙機互動原型（已升級）** | https://stiflers1201.github.io/life-backup-demo/redesign_preview.html | http://127.0.0.1:8765/redesign_preview.html | 延續 `fe00863` 既有能力，新增 **三都情境切換（台北大安／台中北屯／高雄左營）** 與 **2B 遲到逾 15 分鐘買家主導決策卡**。 |

| 檔案類型 | 檔案路徑 | 核心內容 |
| :--- | :--- | :--- |
| **ChatGPT 繪本風插畫（3 張）** | `/Users/user/Desktop/AGY/life-backup-demo/assets/hero_family_care.png`<br/>`/Users/user/Desktop/AGY/life-backup-demo/assets/elder_warm_walk.png`<br/>`/Users/user/Desktop/AGY/life-backup-demo/assets/three_cities_lanterns.png` | 溫暖手繪水粉與色鉛筆質感（暖米紙底 `#FAF6EE`），**100% 零 AI 亂碼文字**，已取代舊版企業 PPT 風配圖。 |
| **3C 軌 1｜訪談腳本** | `/Users/user/Desktop/AGY/life-backup-demo/docs/3c_track1_interview_kit.md` | 北中南三都 15 分鐘實地／視訊測試腳本（含 Q5 單次 \$149 vs. 月費 \$299 錨點測試與 0% 抽成種子招募話術）。 |
| **3C 軌 2｜v2.0 防綁死契約** | `/Users/user/Desktop/AGY/life-backup-demo/docs/3c_track2_v2_architecture_contract.md` | 洋蔥式解耦（`phone_e164` 主鍵、單一 `channelAdapter.js`、推播降級路由）、79 區蜂巢資料表與 `1A`/`2B` 訂單狀態機。 |
| **跨機討論中樞** | `/Users/user/Desktop/AGY/ST-TB/人生後援/HANDOFF.md` | 與本檔同步更新。 |

---

## 二、已拍板定案與範圍控管（Scope Lock）

| 決策項目 | 拍板結果 | 實作狀態 |
| :--- | :--- | :--- |
| **延時最小計費單位** | **`1A`｜維持 `+30 分鐘`**（整十直付零摩擦） | ✅ 已於原型及 v2.0 契約鎖定 |
| **遲到 >15 分鐘處置** | **`2B`｜買家主導制**（免責取消轉派候補 / 寬限 +10m，幫手 0 罰款） | ✅ 已實作於 `redesign_preview.html` 與 v2.0 契約 |
| **三都開區策略** | **`1B`｜對外三都 79 區同步集氣 × 對內 5km 蜂巢點燈**（門檻 `15 幫手 + 50 家庭`） | ✅ 已實作於 `official_site.html` 與 `service_regions` 表 |
| **推動路線** | **`3C`｜混合微步法**（實地／視訊快測 ＋ v2.0 契約，暫不動重工後端） | ✅ 雙軌交付完成 |
| **社群 Agent & 自動發文** | **Pending（暫緩）** | ⏸️ 待官網與核心成品確認後再建立 `@Chloe` 與排程 |
| **進階 9 項補丁** | **v2 Backlog（暫不實作）** | ⏸️ 已整理收錄於 `docs/3c_track2_v2_architecture_contract.md` 第四節 |

---

## 三、待老闆確認與外部準備缺件（Next Action）

1. **檢視線上／本機預覽**：先透過上方預覽網址體驗 `official_site.html` 與 `redesign_preview.html`，看完後繼續討論定案。
2. **拍板最終品牌名**：從官網預覽的 `Lumi 露米`、`Nido 暖巢`、`Kori 扣里`、`Wellnest 微棲`、`Poko 波可` 擇一（或自訂）。
3. **執行 3C 軌 1 快測**：使用 `docs/3c_track1_interview_kit.md` 進行台北／台中／高雄快測，收回 Q5 付費錨點回饋。
4. **啟動 Pending 社群專案**：成品確認後，由老闆註冊 FB / IG / Threads 帳號，再請團隊建置社群 Agent 與每日發文排程。
