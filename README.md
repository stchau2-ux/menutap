# MenuTap v2 — rebuilt from scratch (2026-12-18)

Stone rule applied: previous Grok half-finished MenuTap not trusted/followed.
Only the sample menu data and the standard MIT QR library (qrcodejs /
Kazuhiko Arase qrcode-generator) were reused; all UI, flow and copy are new.

## Why the old one didn't work for people
- QR encoded the whole menu as text → extremely dense QR, hard to scan,
  customer sees a plain-text wall. Any menu change = reprint.
- Merchant UI: English-first, JSON/hosting/bytes jargon, 3 unclear tabs,
  prompt dialogs, free-text prices.

## New design (merchant + customer friendly)
3-step bilingual wizard: 1 填餐牌 Fill menu → 2 出 QR Get QR → 3 列印枱卡 Print.
- Step 1: plain form, category/item cards, price number field, allergen
  chips （蛋/奶/麩質/花生/海鮮/大豆）, 🌶 spicy + 售罄 sold-out toggles,
  live phone preview of exactly what customers see, auto-save on device,
  backup download hidden under Advanced. No jargon anywhere.
- Step 2: two modes, link mode recommended and default:
  - 🔗 Link mode: QR holds a short menu URL → sparse, easy scan at table
    distance; menu updates without reprinting. App generates the standalone
    customer menu page (menu.html) to host anywhere / we host for merchant.
  - 📄 Offline text mode: no hosting, scan shows text menu; plain-words
    scanability meter （好掃 / 開始密 / 太密好難掃，建議用連結模式）.
  - Built-in "scan it with your phone now" test step.
- Step 3: A6 table card, print at 100% (QR ≈80mm) or download 300dpi PNG.
- Customer page: mobile-first, big type, categories, prices right-aligned,
  sold-out dimmed + badge, allergens under each item, bilingual.
- Customer page ordering (2026-12-23): generated `menu.html` embeds
  voice (Web Speech `zh-HK`, text fallback) + text ordering over the
  merchant's own menu via `merchantMenu(S.cats)`, waiter readback
  (text + `speechSynthesis` zh-HK) and confirm gated by `canConfirm`
  (uncertain/not-found lines block submission; sold-out lines are excluded
  from readback/total/order).
  - **WhatsApp delivery (real, no backend):** builder Step 1 takes the
    merchant's WhatsApp order number (`S.whatsapp`; bare HK 8-digit gets
    +852, Macau/other must include country code e.g. +853; invalid numbers
    are rejected, never guessed). The normalized number is embedded in the
    generated page (`DATA.whatsapp`). On confirm the page opens a
    `https://wa.me/<number>?text=…` deep link (plus a persistent send
    button) with the full order payload pre-filled — shop, table, items,
    modifiers, qty, line/unit prices, total, order ID, time, customer
    transcript. The customer must press **Send in WhatsApp**; only then
    does the restaurant receive it, so order status is
    `whatsapp_handoff_pending_customer_send` and the page says so plainly.
    A local copy is kept in `localStorage` (`menutap-order-inbox-v1`);
    if that copy fails, WhatsApp delivery still proceeds.
  - **Honest fallback:** no/invalid number → generated page is labelled
    demo, orders stay in that device's local inbox only
    (status `local_demo_not_hosted`), **not** sent to the restaurant.
    Builder shows the same warning live next to the number field and in
    Step 2. Do not sell the no-number page as live ordering.
  Logic is embedded verbatim from `voice-prototype/voice-match.js`
  (`#voice-logic` block, drift-tested; also executable in the builder so
  number normalization is single-source). Sample output (no number, demo
  fallback): `customer-menu-demo.html`.

## Pricing / checkout (unchanged)
HK$199 early / HK$299 regular, existing NORTH DESK Payhip store,
link-only checkout, 14-day refund if scan fails and can't be fixed.
Outreach channel still needs Stone approval (brand IG recommended,
never personal IG). D0 screen-scan gate already PASS 2026-12-18 16:01 HKT;
physical A6 print scan still ideal at onboarding.

## Tests run
- Voice/ordering: `voice-prototype/test-voice-match.js` 14 pass,
  `test-connector.js` 5 pass, `test-generated-menu.js` 19 pass (embedded
  logic verbatim, generated-page UI/labelling/script syntax, confirm gate,
  sold-out exclusion, local inbox, WhatsApp number normalization
  HK/Macau/invalid, order payload + wa.me URL, no-number demo fallback,
  invalid-number fallback, and the generated page's own script run
  end-to-end against a DOM stub for both modes: type → readback → confirm
  → local inbox, and confirm → wa.me deep link opened with payload).
- App JS: both executable script blocks parse (`vm.Script`).
- Vendored QR library exercised in Node with DOM stub: link + full text
  payloads both construct OK.
- Independent scan test: generated QR PNGs (segno) decoded with jsQR —
  link payload decoded exact (37-module sparse QR); full sample text menu
  (1,543 bytes) decoded exact match, confirming density problem of text
  mode and why link mode is default.
- Not done: real-browser visual check and physical print scan (needs
  Stone's phone/printer).

## Files
- index.html — the whole app (open in any browser, works offline)
- customer-menu-demo.html — sample generated customer page (no WhatsApp number, demo fallback)
- voice-prototype/ — voice matching logic, connector, tests
- qrcode.min.js — MIT QR library
- MenuTap-v2.zip — deliverable package for Payhip/trial (pre-dates ordering
  demo; not rebuilt/published)
