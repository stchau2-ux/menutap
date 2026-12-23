# MenuTap Voice-First Ordering — Integration Architecture

Date: 2026-12-18 · Market: Hong Kong small restaurants (茶餐廳 / cafe / 小食店)
Packaging assumption: **HK$199 base** (one-off/early: QR menu + voice ordering to
dashboard/WhatsApp/print, pay-at-counter) · **Pro monthly later** (POS API,
payment links, multi-branch, analytics, SLA). Never promise POS integration
inside the HK$199 base — that is the margin killer.

## 0. Design principles

1. **Canonical model in the middle.** Voice UI, POS, WhatsApp, printer and
   dashboard all speak one MenuTap order/menu schema. Adapters translate at
   the edge; core logic never learns a POS dialect.
2. **No-POS must be a first-class path, not a degraded one.** Most HK small
   shops have no usable POS API. Base product = dashboard + sound alert +
   thermal print + WhatsApp. POS is an optional sink.
3. **At-least-once delivery + idempotency everywhere.** Assume double-taps,
   voice retries, flaky shop Wi-Fi, POS timeouts. Exactly-once is faked with
   dedupe keys, never assumed from transport.
4. **Order, kitchen and payment are three separate state machines.** HK
   reality: order placed → kitchen cooks → pay at counter at the end.
   Coupling them breaks 茶餐廳 flow.
5. **Menu version is pinned to the order.** Price/name snapshot at confirm
   time; later menu edits never mutate a placed order.
6. **Guest needs no account, no app, no phone number** to order at a table.
   Collect personal data only when a feature needs it (PDPO minimisation).

## 1. System shape

```
Guest phone (PWA, QR scan)
  │  voice (Web Speech / ASR) + tap fallback, zh-HK / en
  ▼
MenuTap Edge API ── Table Session Service ── Menu Service (versioned)
  │                        │
  │                   Order Service ── Outbox (DB) ── Dispatcher
  │                        │                              │
  │                        │        ┌─────────────┬───────┼──────────┬─────────┐
  │                        │     Dashboard     Printer  WhatsApp   Email   POS Adapter
  │                        │     (SSE/WS)   (local bridge)          (per vendor)
  ▼                        ▼
Guest status (SSE/poll)  Kitchen callbacks (accept / preparing / ready)
```

- Single modular monolith for MVP (one deployable + Postgres + job queue).
  Split only when a second POS adapter or multi-branch forces it.
- **Local Bridge** (tiny agent on shop PC/tablet, outbound-only WSS long-poll)
  for LAN thermal printers and LAN-only POS. No inbound ports, no static IP,
  no port-forwarding — essential for HK small shops.

## 2. Conventions

| Topic | Rule |
|---|---|
| IDs | Prefixed ULID: `mer_`, `loc_`, `tbl_`, `ses_`, `ord_`, `itm_`, `mod_`, `evt_`, `pay_` |
| Money | Integer minor units (HK cents) + `currency:"HKD"`. Never floats. |
| Time | RFC 3339 with offset, stored UTC, displayed `Asia/Hong_Kong` |
| Language | `zh-HK` primary, `en`, optional `zh-Hans`; every name is a map |
| Versioning | URL `/v1/`; additive fields only within v1; `schema_version` in payloads |
| Errors | `{ "error": { "code": "MENU_VERSION_STALE", "message": "...", "retryable": false } }` |
| Pagination | Cursor: `?cursor=&limit=50`, response `next_cursor` |

## 3. Canonical menu model + sync

MenuTap is source of truth in base; in Pro POS sync, POS *may* be source of
truth for price/availability, MenuTap stays source for voice aliases/photos.

```json
{
  "menu_id": "men_01J...",
  "merchant_id": "mer_01J...",
  "location_id": "loc_01J...",
  "version": 42,
  "status": "published",
  "effective_from": "2026-12-18T07:00:00+08:00",
  "categories": [
    { "category_id": "cat_breakfast", "sort": 1,
      "name": { "zh-HK": "早餐", "en": "Breakfast" },
      "available_hours": [{ "days": [1,2,3,4,5,6,0], "from": "07:00", "to": "11:30" }] }
  ],
  "items": [
    {
      "item_id": "itm_satay_beef_noodle",
      "category_id": "cat_breakfast",
      "sku": "A01",
      "external_ids": { "pos_x": "100231" },
      "name": { "zh-HK": "沙嗲牛肉麵", "en": "Satay Beef Noodles" },
      "voice_aliases": ["沙嗲牛麵", "satay beef noodle", "A餐"],
      "description": { "zh-HK": "配煎蛋及多士" },
      "price_minor": 3800, "currency": "HKD",
      "image_url": "https://cdn.menutap.hk/.../a01.jpg",
      "allergens": ["egg", "gluten", "peanut"],
      "spicy_level": 1,
      "sold_out": false,
      "modifier_groups": [
        { "group_id": "modg_drink", "name": {"zh-HK":"跟餐飲品"},
          "required": true, "min_select": 1, "max_select": 1,
          "options": [
            { "option_id": "mod_milk_tea", "name": {"zh-HK":"熱奶茶"}, "price_delta_minor": 0 },
            { "option_id": "mod_iced_lemon_tea", "name": {"zh-HK":"凍檸茶"}, "price_delta_minor": 300 }
          ]},
        { "group_id": "modg_noodle", "name": {"zh-HK":"麵底"},
          "required": false, "min_select": 0, "max_select": 1,
          "options": [
            { "option_id": "mod_less_noodle", "name": {"zh-HK":"少麵"}, "price_delta_minor": 0 },
            { "option_id": "mod_extra_noodle", "name": {"zh-HK":"加底"}, "price_delta_minor": 800 }
          ]}
      ]
    }
  ]
}
```

Sync rules:

- `GET /v1/locations/{loc}/menu` → full menu + `ETag: "menu-v42"`;
  `If-None-Match` → `304`. Guest PWA caches by version.
- `GET /v1/locations/{loc}/menu/changes?since_version=41` → delta ops
  (`item_upsert`, `item_sold_out`, `price_change`, `category_upsert`) for
  POS/dashboard clients. Sold-out is a **fast path**: single-field update,
  propagates in <5s, does not require republishing the whole menu.
- Publish is atomic: draft → validate (price ≥0, required modifier groups
  have ≥1 option, voice alias collisions warned) → `version+1`.
- Order submission carries `menu_version`. If stale **and** any ordered
  item's price/availability changed → `409 MENU_VERSION_STALE` with the
  diff; guest re-confirms. If only unrelated items changed → accept.
- POS inbound sync (Pro): adapter polls or receives POS webhook, maps to
  canonical, writes as draft or auto-publish per merchant setting; conflicts
  (same item edited both sides) → POS wins on price/sold-out, MenuTap wins
  on aliases/photos/allergens. Every sync writes an audit row.

## 4. Table + session model

QR on table card encodes a **signed, opaque table token**, never a bare
table number (prevents guessing other tables / ordering from home):

```
https://m.menutap.hk/t/{table_token}     // token = HMAC-signed {loc, tbl, token_version}
```

- Scan → `POST /v1/table-sessions` → creates or joins the open session for
  that table → returns short-lived guest JWT (2h, scope: this session only).
- Session: `ses_` + `table_id`, `party_size`, `status: open|bill_requested|closed`,
  `opened_at`, `closed_at`, `rounds[]` (each order = one round 加單).
- Multiple phones at one table join the same session; each order records
  `placed_by: guest_device_id` (random, not identity).
- Anti-prank: staff can require **table activation** (dashboard tap / PIN on
  card rotated daily) before first order; rate-limit orders per session;
  staff can void a round; session auto-closes after payment or 4h idle;
  closing invalidates guest JWTs. Token rotation (`token_version++`)
  kills photocopied QRs.
- Takeaway mode: counter QR → session with `fulfilment:"takeaway"`,
  `pickup_code` (e.g. `A37`) instead of table.

## 5. Canonical order model

```json
{
  "schema_version": "1.0",
  "order_id": "ord_01J...",
  "client_order_id": "c_9f2e...",            
  "merchant_id": "mer_01J...", "location_id": "loc_01J...",
  "session_id": "ses_01J...",
  "table": { "table_id": "tbl_12", "label": "12" },
  "channel": "voice_qr",                      
  "fulfilment": "dine_in",                    
  "menu_version": 42,
  "status": "submitted",
  "kitchen_status": "pending_acceptance",
  "payment_status": "unpaid",
  "currency": "HKD",
  "lines": [
    {
      "line_id": "ln_1",
      "item_id": "itm_satay_beef_noodle",
      "sku": "A01",
      "name_snapshot": { "zh-HK": "沙嗲牛肉麵", "en": "Satay Beef Noodles" },
      "qty": 2,
      "unit_price_minor": 3800,
      "modifiers": [
        { "option_id": "mod_iced_lemon_tea", "name_snapshot": {"zh-HK":"凍檸茶"}, "price_delta_minor": 300 },
        { "option_id": "mod_less_noodle", "name_snapshot": {"zh-HK":"少麵"}, "price_delta_minor": 0 }
      ],
      "line_total_minor": 8200,
      "note": "走青",
      "allergens_snapshot": ["egg","gluten","peanut"],
      "kitchen_status": "pending"
    }
  ],
  "totals": {
    "subtotal_minor": 8200,
    "service_charge_minor": 820,              
    "discount_minor": 0,
    "rounding_minor": 0,
    "grand_total_minor": 9020
  },
  "voice": {
    "transcript": "兩個沙嗲牛肉麵，凍檸茶，少麵走青",
    "language": "zh-HK",
    "asr_confidence": 0.91,
    "confirmed_by_guest": true
  },
  "guest_note": "",
  "external_refs": { "pos_x": null, "whatsapp_message_id": null },
  "created_at": "2026-12-18T12:31:04+08:00",
  "sequence": 7
}
```

Rules: server recomputes all totals from menu snapshot (never trust client
prices); `channel ∈ voice_qr|tap_qr|staff|api|whatsapp`; `sequence` is a
per-order monotonic counter stamped on every event for ordering.

### State machines (independent)

```
status:         draft → submitted → accepted → completed
                              ↘ rejected / cancelled / voided
kitchen_status: pending_acceptance → preparing → ready → served
                              ↘ rejected (reason_code required)
payment_status: unpaid → payment_pending → paid → partially_refunded / refunded
                unpaid → pay_at_counter (terminal for base) / waived
```

Invalid transitions → `422 INVALID_TRANSITION`. Every transition appends an
immutable `order_events` row (actor, from, to, reason, timestamp).

## 6. API endpoints

Guest (guest JWT, session-scoped):
```
POST /v1/table-sessions                 scan QR → session + guest token
GET  /v1/locations/{loc}/menu           ETag-cached canonical menu
POST /v1/sessions/{ses}/orders          submit round (Idempotency-Key required)
GET  /v1/sessions/{ses}/orders          rounds + live status
GET  /v1/sessions/{ses}/events          SSE stream of status changes
POST /v1/sessions/{ses}/bill-request    埋單 request
POST /v1/sessions/{ses}/call-staff
```

Merchant dashboard (staff session, role: owner|manager|cashier|kitchen):
```
GET   /v1/merchant/orders?status=&since=     order queue
POST  /v1/merchant/orders/{ord}/accept       { eta_minutes }
POST  /v1/merchant/orders/{ord}/reject       { reason_code, note }
POST  /v1/merchant/orders/{ord}/kitchen-status { status, line_ids? }
POST  /v1/merchant/orders/{ord}/void         { reason }  (manager+)
POST  /v1/merchant/sessions/{ses}/close      settle + close table
PUT   /v1/merchant/menu/draft                edit; POST .../menu/publish
PATCH /v1/merchant/menu/items/{itm}          { sold_out: true }  (fast path)
GET   /v1/merchant/deliveries?status=dead    DLQ; POST .../{id}/replay
```

Connector / partner (API key or OAuth client-credentials, scoped):
```
GET  /v1/connector/menu                      pull canonical menu
PUT  /v1/connector/menu                      push menu (Pro, if POS is SoT)
PATCH /v1/connector/menu/items/{itm}         price / sold_out updates
GET  /v1/connector/orders?since=&cursor=     poll fallback if webhooks impossible
POST /v1/connector/orders/{ord}/callbacks    kitchen/payment status callback
POST /v1/connector/heartbeat                 adapter liveness + version
```

## 7. Webhooks (open connector spec)

Events: `order.submitted`, `order.accepted`, `order.rejected`,
`order.kitchen_status_changed`, `order.ready`, `order.completed`,
`order.voided`, `payment.status_changed`, `menu.published`,
`menu.item_sold_out`, `session.bill_requested`, `session.closed`.

Envelope:
```json
{
  "event_id": "evt_01J...",
  "event_type": "order.submitted",
  "schema_version": "1.0",
  "occurred_at": "2026-12-18T12:31:04+08:00",
  "merchant_id": "mer_01J...", "location_id": "loc_01J...",
  "order_id": "ord_01J...", "sequence": 1,
  "data": { "...full canonical order snapshot..." }
}
```

- Full snapshot in payload (receiver need not call back); receivers dedupe
  on `event_id`, order on `sequence` per order.
- **Signing:** `MenuTap-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, t + "." + raw_body)>`.
  Receiver rejects if `|now - t| > 300s`. Secrets rotatable with 24h
  dual-secret overlap. Same scheme for inbound callbacks to MenuTap.
- Receiver must return `2xx` within 10s; do work async. `410 Gone` =
  endpoint retired → disable subscription + alert merchant.

## 8. Auth

| Actor | Mechanism |
|---|---|
| Guest | Session-scoped JWT (2h), minted from signed table token |
| Staff | Email/phone + password or magic link; role-based; PIN for shared kitchen tablet |
| Connector (POS/partner) | API key `mt_live_…` (hashed at rest, shown once) **or** OAuth2 client-credentials for larger partners; scopes: `menu:read menu:write orders:read orders:callback payments:read` |
| Local bridge | Per-device keypair; outbound WSS; revocable from dashboard |
| Webhooks | HMAC signing above; optional IP allowlist (Pro) |

Keys are per-location, rotatable, last-used tracked, rate-limited
(guest 60/min/IP, connector 600/min/key default).

## 9. Idempotency

- `POST .../orders` **requires** `Idempotency-Key` (client-generated UUID,
  persisted in PWA before submit). Server stores
  `(merchant_id, key) → request_hash, order_id, response` for 72h.
  Same key + same body → replay original `201` response. Same key +
  different body → `409 IDEMPOTENCY_CONFLICT`.
- Voice double-submit guard: identical cart hash within 30s in same session
  → return existing order with `duplicate_suspected:true` for UI confirm.
- Adapters must pass `order_id` as their external dedupe key to POS; if POS
  has no dedupe, adapter keeps local `order_id → pos_ref` map and checks
  before re-sending after timeout (timeout ≠ failure — query first).
- Webhook receivers dedupe on `event_id` (spec requirement, tested in
  conformance suite).

## 10. Delivery: retry, outbox, dead-letter, escalation

- **Transactional outbox:** order row + delivery rows commit together;
  dispatcher sends. No "order saved but WhatsApp never fired".
- Retry schedule per delivery: `0s, 10s, 30s, 1m, 3m, 10m, 30m, 1h, 3h, 6h`
  with ±20% jitter; then **dead-letter**. Retry on timeout/`5xx`/`429`
  (honour `Retry-After`); no retry on other `4xx` (→ DLQ immediately).
- DLQ visible in merchant dashboard with plain-language reason
  (「POS 連唔到」) + one-tap replay; MenuTap ops alerted if DLQ age >15m
  during opening hours.
- Circuit breaker per endpoint: 10 consecutive failures → pause 5m,
  deliveries queue, dashboard shows channel health (green/amber/red).
- **Acceptance escalation (the HK-critical bit):** delivery ≠ acceptance.
  If no `accept` within merchant-set threshold (default 90s lunch peak):
  re-alert dashboard sound → WhatsApp to owner → phone-call/SMS fallback
  (Pro). Guest UI shows 「餐廳確認中」 until accepted, never fake-confirms.

## 11. POS adapter pattern

```ts
interface PosAdapter {
  capabilities(): { menuPush: boolean; menuPull: boolean; orderInject: boolean;
                    kitchenCallbacks: boolean; paymentSync: boolean; tableSync: boolean };
  pullMenu(loc): Promise<CanonicalMenu>;
  pushOrder(order: CanonicalOrder): Promise<{ externalRef: string }>;
  fetchOrderStatus(externalRef): Promise<KitchenStatus>;   // for poll-only POS
  healthCheck(): Promise<{ ok: boolean; detail?: string }>;
}
```

- One adapter package per POS vendor; mapping tables
  `external_ids` (item/modifier/table) stored per location; unmapped item →
  order still delivered via fallback channel + mapping task created, never
  silently dropped.
- Adapter types: (a) cloud API, (b) local bridge to LAN POS, (c) generic
  webhook (partner implements §7 — the **open connector**; publish spec +
  sandbox + conformance tests so any POS/dev can self-integrate),
  (d) poll adapter for legacy systems, (e) file/CSV menu import only.
- Conformance suite: signed webhook verify, dedupe replay, stale menu,
  sold-out race, reject with reason, DLQ replay. Passing = "MenuTap Ready".
- **Commercial rule:** first adapter for a POS used by ≥5 paying Pro shops;
  bespoke one-shop POS work is paid setup, not roadmap.

## 12. Fallback channels (base product, in priority order)

1. **Dashboard** (tablet/browser): SSE live queue, loud repeating alert
   until accept, kitchen view (big type, zh-HK), works on any old iPad.
2. **Thermal print** via local bridge → ESC/POS 80mm: kitchen ticket
   (table, time, items, modifiers bold, notes, allergens) + optional
   cashier copy. Print queue store-and-forward; reprint button; paper-out
   surfaces on dashboard. Cloud-printer option where bridge impossible.
3. **WhatsApp** (official WhatsApp Business Platform, merchant's own number):
   order summary to shop number; owner escalation. Respect 24h window /
   template rules; never personal-number automation. Guest notifications
   only with explicit opt-in.
4. **Email**: end-of-day summary + DLQ alerts; not a real-time order path.
5. **SMS/call escalation**: Pro only (cost per message).

Merchant picks primary + escalation chain per location; every channel
delivery is a tracked row (`channel, status, attempts, ack_at`).

## 13. Payment status

- **Base:** `pay_at_counter` — FPS / PayMe / AlipayHK / WeChat Pay HK / cash
  handled by shop as today; staff marks paid on session close. Zero PCI scope.
- **Pro:** payment link/QR via PSP (Stripe/Adyen/local acquirer) —
  `POST /v1/sessions/{ses}/payment-intents` → hosted page; PSP webhook
  (verified signature) drives `payment_status`; supports split-bill
  (multiple intents per session), partial refund, service charge 10%,
  rounding to HK$0.10. MenuTap never touches card numbers.
- Kitchen firing rule configurable: fire on submit (dine-in default) vs
  fire on paid (takeaway default).

## 14. Kitchen status callbacks

`POST /v1/connector/orders/{ord}/callbacks` (signed, idempotent via
`callback_id`):
```json
{ "callback_id": "cb_...", "type": "kitchen_status",
  "status": "preparing", "eta_minutes": 8,
  "line_ids": ["ln_1"], "actor": "pos_x", "occurred_at": "..." }
```
Reject reasons enum: `sold_out | kitchen_closed | too_busy | item_unavailable | other`.
Callbacks fan out to guest SSE + dashboard; out-of-order callbacks ignored
by `sequence`/timestamp guard. Dashboard buttons are the same API — POS and
staff share one path.

## 15. Voice-specific safeguards

- ASR result → structured cart → **guest confirms on screen** (items,
  modifiers, total) before submit. Never auto-submit voice alone.
- Low confidence (<0.75) or ambiguous alias (e.g. 凍檸茶 vs 凍奶茶) →
  tap-to-choose clarification chips. Allergen-relevant modifier missing →
  explicit prompt.
- Transcript stored with order (dispute evidence); raw audio **not** stored
  by default (see §16). Cantonese alias dictionary per merchant is a
  first-class menu field (`voice_aliases`), editable in dashboard.

## 16. Security + PDPO (Hong Kong)

- Data minimisation: dine-in ordering needs **no** name/phone/email.
  Optional phone only for WhatsApp ready-notification, with separate
  consent; marketing consent never bundled.
- PICS (Personal Information Collection Statement) in guest PWA + merchant
  DPA; purposes stated; access/correction request path (PDPO DPP6).
- Retention: orders 24 months (accounting/disputes) then anonymise;
  transcripts 90 days; audio not retained; guest device IDs rotate per session.
- Encryption TLS 1.2+ in transit, AES-256 at rest; secrets in KMS/vault;
  API keys hashed; audit log for menu publish, void, refund, key rotation,
  DLQ replay. Staff roles least-privilege; kitchen role cannot see revenue.
- Abuse: signed table tokens, rate limits, session order caps, staff void,
  CAPTCHA only on suspected abuse (never in normal table flow).
- Hosting region: HK or Singapore; sub-processors listed (ASR, WhatsApp BSP,
  PSP); breach notification runbook aligned to PCPD guidance.

## 17. Offline behaviour

| Failure | Behaviour |
|---|---|
| Guest phone loses signal after scan | Cached menu (versioned) still browsable; order queued in PWA with `client_order_id`, UI clearly 「未送出，連線後自動送」; auto-submit on reconnect with same idempotency key |
| Shop internet down | Dashboard shows offline banner; local bridge keeps printing already-received orders; new orders queue server-side and deliver on reconnect; escalation to WhatsApp/mobile data path |
| POS down | Orders route to print/dashboard fallback automatically; adapter retries; on recovery, replay in sequence, dedupe by `order_id` |
| Printer jam/out of paper | Dashboard alert + WhatsApp escalation; reprint from queue |
| MenuTap down | QR falls back to cached menu page (read-only) + 「請向店員落單」; status page; no silent order loss — unacked orders are visibly unconfirmed |

Offline text-mode QR (current v2) remains **menu-only**; ordering requires
link mode. State this in sales copy — do not oversell.

## 18. Observability + support

Per-location channel health, order funnel (submitted→accepted latency p50/p95),
DLQ age, adapter heartbeat, ASR confidence distribution, menu version drift.
Support view: one screen per shop — last order, channel status, replay button.
Target: p95 submit→dashboard <2s; accept-alert escalation at 90s.

## 19. MVP roadmap (solo dev + AI assist; effort = focused dev days)

| Phase | Scope | Effort | Gate to proceed |
|---|---|---|---|
| 0. Spec + sandbox | This spec, mock connector, conformance tests, sample payloads | 3–5d | A dev can integrate from docs alone |
| 1. Base ordering | Table sessions, canonical menu/order, guest PWA voice+tap confirm, dashboard queue + accept/reject/ready, pay-at-counter | 15–20d | 3 pilot shops take real lunch orders |
| 2. Print + WhatsApp | Local bridge, ESC/POS tickets, WhatsApp order/escalation, DLQ dashboard + replay | 8–12d | Shop runs a full day without dashboard babysitting |
| 3. Open API/webhooks | API keys, signing, webhook dispatcher hardening, docs site, sandbox keys | 5–8d | First external/generic-webhook integration live |
| 4. Pro payments | PSP payment links, split bill, refunds, fire-on-paid | 8–12d | Shops ask to prepay takeaway |
| 5. First POS adapter | Highest-demand POS among Pro shops, menu sync, kitchen callbacks | 10–20d per POS | ≥5 Pro shops on same POS |
| 6. Scale | Multi-branch, analytics, alias learning from transcripts, call/SMS escalation | ongoing | Churn/upsell data justifies |

Packaging: HK$199 base = Phases 1–2. Pro monthly = Phases 3–6 features.
Charge POS onboarding as setup fee; cap free support scope in writing.

## 20. Open decisions

1. ASR provider for Cantonese (accuracy in noisy 茶餐廳 is the product risk —
   test with real lunch-peak recordings before Phase 1 UI polish).
2. WhatsApp BSP choice + per-message cost pass-through.
3. Which POS first — decide from pilot shops, not vendor promises.
4. Bridge hardware: shop PC vs supplied Android tablet vs cloud printer.
5. Pro price point (suggest HK$199–299/mo/location) once Phase 4–5 exist.
