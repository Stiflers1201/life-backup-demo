# 3C 軌 2｜雙世界 v2.0 核心 SA/SD 防綁死契約（精簡落地版）

> **目的**：將既有單世界（僅親子）v1.0 文件 [sd_architecture.md](file:///Users/user/Desktop/AGY/ST-TB/人生後援/docs/sd_architecture.md) 升級為支援 **親子＋銀髮雙世界**、**三都蜂巢點燈開城（決策 `1B`）**、**`+30 分` 延時（決策 `1A`）**、**遲到逾 15 分買家主導（決策 `2B`）** 與 **LINE LIFF 洋蔥式解耦防綁死** 的 v2.0 工程契約。  
> **範圍紀律**：依老闆「`4. v2 再說吧`」指示，高階外掛項目統一收斂於文末 `v2 Backlog`，本階段僅鎖定核心骨架。

---

## 一、防綁死洋蔥架構（95% 自家核心 × 5% 可替換插頭）

```mermaid
flowchart TB
    subgraph ADAPTER["最外層 5%：可拔插通道層"]
        A1["channelAdapter.js\n(LINE LIFF 登入 / 標準 PWA 網頁自動降級)"]
        A2["notificationAdapter\n(LINE Push -> SMS / Web Push 降級路由)"]
    end
    subgraph CORE["核心 95%：Zero Lock-in 資產"]
        B1["雙世界前端 PWA\n親子急援 / 銀髮急援"]
        B2["Cloud Run / Edge Functions\nC1-C9 硬鎖 + 1A 延時 + 2B 遲到買家主導"]
        B3["Supabase PostgreSQL + Storage\n以 phone_e164 為主鍵（不綁死 line_user_id）"]
    end
    ADAPTER <--> CORE
```

### 核心修正：解除 v1.0 `line_user_id NOT NULL` 綁死
| 修正點 | v1.0 舊設計風險 | v2.0 契約解法 |
| :--- | :--- | :--- |
| **身分主鍵解耦** | `providers` 與 `buyer_profiles` 直接將 `line_user_id` 設為 `NOT NULL` | 新增獨立 **`users(id UUID PK, phone_e164 TEXT UNIQUE NOT NULL)`**；另設 **`user_identities(user_id FK, channel ENUM['LINE','PHONE_OTP','APPLE','GOOGLE'], external_uid)`**。就算 LINE LIFF 移除，用戶以原手機 OTP 登入，歷史訂單與證照 100% 保留。 |
| **前端載入封裝** | 業務元件直接散落呼叫 `liff.*` | 全站僅允許 `channelAdapter.js`（單一檔）呼叫 `liff.init()`；偵測非 LINE 環境自動切換 PWA 模式。 |
| **推播成本與備援** | 寫死呼叫 LINE Messaging API | 商業邏輯只呼叫 `notify(user_id, event_type, urgency)`；一般畫面狀態改走免費 Supabase Realtime，急單走 LINE Push，失敗自動降級 SMS。 |

---

## 二、三都 79 區蜂巢點燈資料模型（對應決策 `1B`）

* **對外**：台北（12 區）、台中（29 區）、高雄（38 區）全數開放官網卡位與幫手預登。
* **對內**：單筆急援嚴守 `radius_km = 5.0` 半徑鎖，且僅在行政區達到開城門檻後切換為 `ACTIVE`。

```sql
CREATE TABLE service_regions (
    region_code TEXT PRIMARY KEY, -- e.g., 'TPE-DAAN', 'TXG-BEITUN', 'KHH-ZUOYING'
    city_code TEXT NOT NULL CHECK (city_code IN ('TAIPEI', 'TAICHUNG', 'KAOHSIUNG')),
    district_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'WAITLIST' CHECK (status IN ('WAITLIST', 'ACTIVE')),
    provider_threshold INTEGER NOT NULL DEFAULT 15,
    family_threshold INTEGER NOT NULL DEFAULT 50,
    verified_providers_count INTEGER NOT NULL DEFAULT 0,
    family_waitlist_count INTEGER NOT NULL DEFAULT 0,
    radius_km NUMERIC(4,1) NOT NULL DEFAULT 5.0,
    activated_at TIMESTAMPTZ
);
```

---

## 三、訂單狀態機契約（納入 `1A +30 分延時` 與 `2B 遲到逾 15 分買家主導`）

### 核心新增欄位（`orders` 表）
* `world_mode TEXT NOT NULL CHECK (world_mode IN ('ELDERCARE', 'CHILDCARE'))`
* `agreed_start_at TIMESTAMPTZ NOT NULL`、`agreed_end_at TIMESTAMPTZ NOT NULL`
* `base_minutes INTEGER NOT NULL`、`overtime_minutes INTEGER NOT NULL DEFAULT 0 CHECK (overtime_minutes % 30 = 0)`（**強制落實決策 `1A`：`+30 分鐘` 為最小計費步長**）
* `agreed_hourly_rate_ntd INTEGER NOT NULL`（搭配 85% 底價四捨五入至十位檢核）
* `provider_arrived_slid_at TIMESTAMPTZ`（**以幫手完成 Slide-to-Arrive 時間戳作為遲到判定唯一基準**）
* `late_grace_extended_until TIMESTAMPTZ`（買家點選「已聯繫，再寬限 +10 分鐘」後寫入）
* `cancelled_reason TEXT CHECK (cancelled_reason IN ('BUYER_CANCEL_LATE_15M_2B', 'PROVIDER_DECLINED_0_PENALTY', 'OTHER'))`

### `2B` 遲到逾 15 分鐘買家主導狀態機（嚴守 C5 供給方 0 罰款）

```mermaid
stateDiagram-v2
    [*] --> ACTIVE_EN_ROUTE: 幫手確認接單
    ACTIVE_EN_ROUTE --> SLID_ARRIVED: 幫手完成 Slide-to-Arrive
    ACTIVE_EN_ROUTE --> LATE_15M_UNLOCKED: now() > agreed_start_at + 15m\n且 provider_arrived_slid_at IS NULL
    LATE_15M_UNLOCKED --> ACTIVE_GRACE_10M: 買家點選「已聯繫，再寬限 +10m」\n(寫入 late_grace_extended_until)
    ACTIVE_GRACE_10M --> SLID_ARRIVED: 寬限內完成滑動到場
    LATE_15M_UNLOCKED --> CANCEL_REASSIGN_2B: 買家點選「免責取消並轉派候補」\n(幫手 0 罰款 / 無車馬費求償)
    ACTIVE_GRACE_10M --> CANCEL_REASSIGN_2B: 逾寬限仍未到場，買家觸發免責取消
    CANCEL_REASSIGN_2B --> WAIT_CANDIDATE_ACCEPT: 系統自動派送下一位 5km 內在線候補
```

### API 契約端點摘要（Phase 2 開發直接對接）
| 端點 | 用途 | 強制商業／法務守門員 |
| :--- | :--- | :--- |
| `POST /api/v2/waitlist/light-up` | 三都 79 區點燈卡位 | 寫入 `service_regions` 計數；達標 `15+50` 自動切換 `ACTIVE` |
| `POST /api/v2/orders/{id}/overtime` | **決策 `1A` 雙向延時** | 僅接受 `delta_minutes = 30`，需雙方確認，即時重算現金直付總額（0 平台抽成） |
| `POST /api/v2/orders/{id}/late-decision` | **決策 `2B` 買家主導** | 僅在 `now > agreed_start_at + 15m` 且未滑到場時解鎖；支援 `REASSIGN` 與 `GRACE_10M` |
| `POST /api/v2/orders/{id}/arrive-slide` | **雙軌到場驗證** | 寫入伺服器時間戳 `provider_arrived_slid_at`；親子檢核 4 碼 PIN、銀髮檢核 200m GPS＋門牌存證 |

---

## 四、已延後之 `v2 Backlog` 清單（依老闆指示「v2 再說吧」暫不實作）

| 項目 | 原建議來源 | 延後至 v2 原因與觸發條件 |
| :--- | :--- | :--- |
| **@Chloe 社群 Agent + FB/IG/Threads 每日發文排程** | 老闆指示 `2. Pending` | 待官網與核心成品確認後，由老闆建好 Meta 帳號再一鍵啟動 |
| **9.1 B2B 企業員工隱形請假損失計算機** | Leo | 滿 50 單 B2C 戰報出爐、準備大規模敲企業 HR 時再上線 |
| **9.2 台北捷運站點／線別深度標籤篩選** | Leo | 待台北各行政區突破點燈門檻、進入實單大量配對時補齊 |
| **9.3 到宅保母「跨縣市居托登記屬地比對鎖」** | Frank | 現階段蜂巢 5km 先鎖單區行政區，開放跨市邊界單（如新北↔台北）前實作 |
| **9.4 單日／單次專業責任險線上投保導購串接** | Frank | 初期審核人工核對既有保單；量體放大後再串產險 API |
| **9.5 LINE 藍盾認證帳號申請與正式網域綁定** | Alex | 屬商業商號登記後之外部申請事項 |
| **9.6 全站 UTM + Meta Pixel + GA4 漏斗埋點** | Alex | 待正式網域上線投放社群流量前統一埋入 |
| **9.7 遠距 10 分鐘視訊真人審核排程系統** | Alex | 初期 SEED 夥伴先用表單＋人工 LINE 視訊，破百人再系統化 |
| **9.8 `2C` 準時達人徽章與無故失聯冷靜休眠** | Alex / Frank | 依拍板先採純淨版 `2B` 買家主導制，後續視數據決定是否加徽章 |
