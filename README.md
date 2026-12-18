# MenuTap

Digital QR menu builder for cafés and small restaurants. Runs in the browser on the owner's computer. No website, no monthly fee — 唔使網站，唔使月費，掃碼睇餐牌。

## Status
Validation-ready local product (not published / not listed / not for sale yet).
Free trial planned for 5–10 Hong Kong shops; outreach only after owner approval.
See `VALIDATION.md` for the 14-day validation plan and success/kill criteria.

## Who pays
Café / bakery / small-restaurant owners who change dishes, prices, and sold-out items often.

## What buyers get
- Local app (`app/`): edit shop + dishes, live preview
- Menu-text QR (no website) + bilingual A6 table card (QR ≈80mm, print at 100%)
- Menu picture PNG (WhatsApp / social)
- Optional link QR if the owner hosts the downloaded HTML themselves
- Export / import JSON backup
- Sample Harbour Café menu with Chinese (凍檸茶) and sold-out items

## Run locally
Double-click `app/index.html`, or:
```bash
cd app && python3 -m http.server 8794
```
Open http://127.0.0.1:8794/

Or see `docs/START-HERE.txt` and `docs/HOW-TO-USE.md`.

## Honest limits (keep in sales copy)
- Text QR and menu picture must be remade and reprinted/resent after menu edits
- QR capacity 2,950 bytes at low error correction, 2,328 at medium (measured 2026-12-18); Chinese ≈ 3 bytes/char. Bilingual full menus fit roughly 12–15 dishes with descriptions, ~30 without, ~60 names-only (dense)
- Customers see plain text from the text QR, not a designed page
- Dense codes need large print; always test with a real phone (computer decode ≠ phone scan)
- Designed live menu page that updates without reprinting still needs hosting (not included)
- No ordering, payments, hosting, or multi-device sync

## Third-party
See `docs/SOURCES.md` and `docs/LICENCES.md` (QRCode.js, MIT).

## Pricing (decided 2026-12-18; not yet on sale)
- Free 14-day trial for the first 5–10 shops (assisted setup)
- Early bird: HK$199 one-time
- Regular: HK$299 one-time
- No monthly fee (no hosting/ordering included)
