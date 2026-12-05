# Lumi 露米｜雙世界即時後援平台 — Session 交接與專案現況總覽

> **一句話掌握現在進度（費曼白話版）**：  
> 品牌已正式定名為 **`Lumi 露米`**！我們已完成 **官方品牌形象網站（ChatGPT 溫暖繪本風插畫 ＋ 台北 12 區／台中 29 區／高雄 38 區全區蜂巢點燈集氣）**、升級版 **雙機互動原型（含 `1A` +30 分延時、`2B` 遲到逾 15 分鐘買家主導免責轉派／寬限 +10 分、三都情境切換）**，以及 **3C 雙軌訪談腳本與 v2.0 洋蔥式防綁死 SA/SD 契約**。

---

## 一、線上展示與預覽空間（前端預覽鐵律）

> **⚠️ 前端預覽空間規範（已寫入 [AGENTS.md](file:///Users/user/Desktop/AGY/AGENTS.md)）**：  
> 凡產出或修改 HTML／網頁原型要請使用者檢視時，必須先部署至可直接瀏覽渲染畫面的預覽空間（GitHub Pages 線上網址 ＋ 本機 HTTP 預覽伺服器），禁止只提供 `file://` 原始碼連結。

| 預覽入口 | 線上公開網址（GitHub Pages） | 本機即時預覽網址 | 核心內容 |
| :--- | :--- | :--- | :--- |
| **Lumi 露米・品牌形象官網** | https://stiflers1201.github.io/life-backup-demo/official_site.html | http://127.0.0.1:8765/official_site.html | 鎖定 **`Lumi 露米`** 品牌識別、3 張溫暖繪本風插畫、雙世界隔離介紹、**三都 79 區蜂巢點燈排行榜（1B）**、內嵌雙機沙盒與 B2B 合作入口。 |
| **Lumi 露米・雙機互動原型** | https://stiflers1201.github.io/life-backup-demo/redesign_preview.html | http://127.0.0.1:8765/redesign_preview.html | 支援 **三都情境切換（台北大安／台中北屯／高雄左營）**、**`1A` +30 分延時** 與 **`2B` 遲到逾 15 分鐘買家主導決策卡**。 |

| 檔案類型 | 檔案路徑 | 核心內容 |
| :--- | :--- | :--- |
| **ChatGPT 繪本風插畫（3 張）** | `/Users/user/Desktop/AGY/life-backup-demo/assets/hero_family_care.png`<br/>`/Users/user/Desktop/AGY/life-backup-demo/assets/elder_warm_walk.png`<br/>`/Users/user/Desktop/AGY/life-backup-demo/assets/three_cities_lanterns.png` | 溫暖手繪水粉與色鉛筆質感（暖米紙底 `#FAF6EE`），**100% 零 AI 亂碼文字**。 |
| **3C 軌 1｜訪談腳本** | `/Users/user/Desktop/AGY/life-backup-demo/docs/3c_track1_interview_kit.md` | 北中南三都 15 分鐘實地／視訊測試腳本（含 Q5 單次 \$149 vs. 月費 \$299 錨點測試與 0% 抽成種子招募話術）。 |
| **3C 軌 2｜v2.0 防綁死契約** | `/Users/user/Desktop/AGY/life-backup-demo/docs/3c_track2_v2_architecture_contract.md` | 洋蔥式解耦（`phone_e164` 主鍵、單一 `channelAdapter.js`、推播降級路由）、79 區蜂巢資料表與 `1A`/`2B` 訂單狀態機。 |
| **跨機討論中樞與決策紀錄** | `/Users/user/Desktop/AGY/ST-TB/人生後援/HANDOFF.md`<br/>`/Users/user/Desktop/AGY/ST-TB/docs/01-decisions.md` | 同步維護最新交接狀態與 `DEC-001`～`DEC-008` 決策紀錄。 |

---

## 二、已拍板定案與範圍控管（Scope Lock）

| 決策項目 | 拍板結果 | 實作狀態 |
| :--- | :--- | :--- |
| **品牌名稱（DEC-008）** | 正式定名為 **`Lumi 露米`**（移除其他候選名稱與切換列） | ✅ 已鎖定並同步推送至雙 Repo |
| **延時最小計費單位（DEC-006）** | **`1A`｜維持 `+30 分鐘`**（整十直付零摩擦） | ✅ 已於原型及 v2.0 契約鎖定 |
| **遲到 >15 分鐘處置（DEC-006）** | **`2B`｜買家主導制**（免責取消轉派候補 / 寬限 +10m，幫手 0 罰款） | ✅ 已實作於 `redesign_preview.html` 與 v2.0 契約 |
| **三都開區策略（DEC-007）** | **`1B`｜對外三都 79 區同步集氣 × 對內 5km 蜂巢點燈**（門檻 `15 幫手 + 50 家庭`） | ✅ 已實作於 `official_site.html` 與 `service_regions` 表 |
| **推動路線（DEC-007）** | **`3C`｜混合微步法**（實地／視訊快測 ＋ v2.0 契約，暫不動重工後端） | ✅ 雙軌交付完成 |
| **社群 Agent & 自動發文** | **Pending（暫緩）** | ⏸️ 待老闆確認啟動後，註冊 FB/IG/Threads 帳號再建立 `@Chloe` 與排程 |
| **進階 9 項補丁** | **v2 Backlog（暫不實作）** | ⏸️ 收錄於 `docs/3c_track2_v2_architecture_contract.md` 第四節 |

---

## 三、待老闆確認與外部準備缺件

1. **三都實測回饋與 Q5 買家端定價收斂**：使用 `docs/3c_track1_interview_kit.md` 收集 10–15 組回饋，決定 Q5 採單次固定科技費（如 NT\$149）、安心通行證月票（如 NT\$299）或混合制。
2. **外部帳號與基建準備**：正式網域（Domain）、LINE 官方帳號與 LIFF ID、真實 Waitlist 表單端點、Supabase＋GCP Cloud Run 專案、商號統編與客服信箱。
3. **喚醒 Pending 社群專案**：當準備好推廣時，由老闆完成 FB / IG / Threads 帳號註冊並喚醒團隊建置 `@Chloe` 每日發文與法務濾網。

---

## 四、新 Session 開場複製貼上提示詞

```text
請先讀取 /Users/user/Desktop/AGY/life-backup-demo/HANDOFF.md 與 /Users/user/Desktop/AGY/ST-TB/docs/01-decisions.md（目前品牌已正式定名為「Lumi 露米」，官網展示：https://stiflers1201.github.io/life-backup-demo/official_site.html ，雙機原型：https://stiflers1201.github.io/life-backup-demo/redesign_preview.html ）。所有已定案規格包含：1A（+30 分延時）、2B（遲到 >15 分買家主導免責轉派）、1B（台北 12 區／台中 29 區／高雄 38 區蜂巢點燈開區）、3C（實地快測＋v2.0 洋蔥防綁死契約）。提醒遵守 AGENTS.md 的「前端預覽空間鐵律」。接下來我想討論／啟動：1）三都實測回饋與 Q5 買家端收費定案；2）正式網域、LINE LIFF 與 Supabase/Cloud Run 後端開工；或 3）喚醒 Pending 中的社群 Agent 與 FB/IG/Threads 每日發文排程。請 Alex 先幫我對齊目前優先順序。
```
