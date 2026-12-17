# MenuTap — sale readiness evidence

**Time:** 2026-12-17 ~13:45 HKT  
**Scope:** Local downloadable product only. Nothing published, listed, deployed, spent, or made public.

## What a buyer can do (verified)

Verified in headless Chrome against `app/` on this machine (CDP + jsQR). **Computer decode is not a phone camera scan.**

1. Open `app/index.html` via `python3 -m http.server` (or file open).
2. See sample **Harbour Café** with Chinese **凍檸茶** and two sold-out drinks.
3. **Menu** tab — edit dishes; toggle sold-out (verified: Eggs Benedict marked sold out, then reflected in QR text).
4. **Shop** tab — generate **menu-text QR**; status showed full menu ~485 / ~2,950 bytes.
5. **Download menu-text QR** (PNG) — works.
6. **Print table card** — bilingual card HTML produced (“Scan to read our menu” / “掃碼睇餐牌”) with embedded QR.
7. **Download menu picture** — PNG produced (~402 KB, valid PNG signature).
8. **Export** tab — backup JSON export/import controls and **Reset to sample menu** present; limits copy is in the app.

### Decode results (jsQR on this computer)

| Artefact | Decode | Match |
| --- | --- | --- |
| Downloaded menu-text QR (after edit: Eggs Benedict sold out) | OK — Harbour Café menu text incl. 凍檸茶 + SOLD OUT marks | Matches table-card QR from same session |
| Table-card QR (same session) | OK — identical payload | Matches downloaded text QR |
| Sample menu-text QR (fresh default) | OK — 凍檸茶; 2× SOLD OUT (Flat White, Yuzu Soda) | Matches sample table-card QR and on-screen preview text |

Evidence files: `checks/sale-verify/` (decoded txt, downloads, `report.json`).

Synced same current **sample** menu into `checks/downloads/harbour-café-menu-text-qr.png`, `checks/downloads/harbour-café-menu.png`, and `checks/regenerated/app-menu-text.txt` + QR PNGs.

## Honest limits still present

- Text QR and menu picture must be remade and reprinted/resent after edits.
- QR capacity ~2,950 bytes (low EC); Chinese ≈ 3 bytes/char; dense codes need large print.
- Text QR → plain text on the phone, not a designed page.
- No hosting included for a live designed page that updates without reprinting.
- No multi-device sync; data in `localStorage` (`menutap.v1`) only.
- No ordering / payments.
- **No real-phone scan yet** on this product pass.

## What still blocks putting it on sale

1. **COO confirmation** that the product actually works for a sale listing (per instruction: do not list until confirmed).
2. **Real phone scan** of a printed table card (camera apps vary).
3. **Sales channel / payment / listing page** not set up (and must not be opened without approval).
4. Optional later: hosting path if selling a “live web menu” promise — not required for the no-hosting text-QR / picture product as it stands.

## GitHub repo or public link

**None for MenuTap** on this computer. No MenuTap git remote or public URL found. (Unrelated skill clones exist under `/workspace` and were not touched.)

## Third-party materials

See `docs/SOURCES.md` and buyer `LICENCES.md`: **QRCode.js** (`app/qrcode.min.js`) from davidshimjs/qrcodejs, **MIT** (allows commercial sale with notice). Local patches documented there. Check-only `jsqr` / `pngjs` are not in the buyer zip.

## Buyer package

- Folder: `/workspace/new-business-next/menutap/buyer-package/MenuTap/`
- Zip: `/workspace/new-business-next/menutap/buyer-package/MenuTap-buyer.zip`
- Contains: `START-HERE.txt`, `HOW-TO-USE.md`, `LICENCES.md`, `docs/`, `app/*` only — **no** `checks/`, `node_modules`, or `_backup*`.

## Confirmation

Nothing was published, listed, deployed, spent, shared externally, or pushed to GitHub in this work.
