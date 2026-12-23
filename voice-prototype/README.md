# MenuTap 語音落單原型 (2026-12-18, Stone idea)

食客唔想喺 QR 餐牌搵嚟搵去撳：撳掣講嘢好似同伙計落單，系統搵最接近菜式，覆單確認先入單。

- `menutap-voice-demo.html` — 單檔 demo（已複製去 `~/workspace/your_files/menutap-voice-demo.html` 俾 Stone 試）
- `voice-match.js` — 純配對邏輯（Node/瀏覽器共用），連 `merchantMenu(cats)`、
  `canConfirm(lines)`、本機收件箱 `submitToInbox/loadInbox`
- `test-voice-match.js` — 14 tests, all pass (`node test-voice-match.js`)
- `test-generated-menu.js` — 11 tests：生成客人頁嵌入、覆單/確認閘、本機收件箱
- `demo-template.html` — demo 模板，`__LOGIC__` 會被 voice-match.js 取代生成單檔

## 功能
- Web Speech API `zh-HK` 語音輸入（Chrome/Android 較好），唔支援自動轉打字 fallback
- Fuzzy 配對：別名、粵語 ASR 同音錯字（牛南面→牛腩麵、凍寧茶→凍檸茶）、bigram+Levenshtein
- 數量（一碗/兩杯）+ 修飾詞（少辣/走蔥/少甜/少冰等 27 個）
- 多樣一次講：「一碗牛腩麵少辣、一杯凍檸茶少甜」
- 唔肯定（分數接近）→ 俾 2–3 個選擇撳，唔亂估；售罄會標明；冇嘅菜式老實講冇
- 覆單 UI + 語音覆單（speechSynthesis zh-HK）：「覆單：牛腩麵少辣、凍檸茶少甜，合共 HK$90。係咪要呢啲？」確認先「落單」

## 已嵌入客人餐牌頁 (2026-12-23)
- `../index.html` 生成嘅 `menu.html` 而家包語音＋打字落單面板：用
  `merchantMenu(S.cats)` 配商戶自己餐牌、伙計覆單（文字＋zh-HK 語音）、
  `canConfirm` 閘（唔肯定／冇呢樣唔入得單；售罄唔計入覆單同總數），
  確認後入**本機收件箱**（`localStorage` `menutap-order-inbox-v1`，
  狀態 `local_demo_not_hosted`），同頁顯示最近訂單。
- 頁面同 builder 都有老實標籤：未有 hosted 後台，訂單只喺客人部機，
  唔會送去餐廳／廚房，唔係真落單。範例：`../customer-menu-demo.html`。
- 邏輯喺 builder 以 `#voice-logic` 原文嵌入 `voice-match.js`，test 會捉 drift。

## 未做 / 下一步
- 真入單後端（hosted inbox／廚房／POS）— 而家只係本機示範，冇送去廚房/POS
- iPhone Safari 語音辨識支援差 — 真產品可能要後端 ASR（成本/私隱要 Stone 批）
- 用真餐廳餐牌 + 真人廣東話測試準確度

## Connector 更新 (2026-12-18 晚)
- `connector.js` — canonical order payload (schema 1.0) + delivery routing (dashboard→打印→WhatsApp，POS adapter 可選) + WhatsApp 後備文字
- `test-connector.js` — 5 tests pass；demo 確認後顯示單號/送單鏈/開放 payload
- 完整架構：`../INTEGRATION_ARCHITECTURE.md`；策略報告：goals/grok/.../menutap-voice-research/menutap-voice-first-pos-integration-2026-12-18.md
