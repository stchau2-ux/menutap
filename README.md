# MenuTap

Digital QR menu builder for cafés and small restaurants. Runs in the browser on the owner’s computer.

## Status
Downloadable local product (not published / not listed yet). No hosting account included. No public source repository for this product on this machine.

## Who pays
Café / restaurant / bakery owners who change dishes, prices, and sold-out items often.

## What buyers get
- Local app (`app/`): edit shop + dishes, live preview
- Menu-text QR (no website) + bilingual A6 table card
- Menu picture PNG (WhatsApp / social)
- Optional link QR if the owner hosts the downloaded HTML themselves
- Export / import JSON backup
- Sample Harbour Café menu with Chinese (凍檸茶) and sold-out items

## Run locally
```bash
cd app && python3 -m http.server 8794
```
Open http://127.0.0.1:8794/

Or see `docs/START-HERE.txt` and `docs/HOW-TO-USE.md`.

## Honest limits (keep in sales copy)
- Text QR and menu picture must be remade and reprinted/resent after menu edits
- QR capacity ~2,950 bytes (byte mode, low error correction); Chinese ≈ 3 bytes/char; medium holds less
- Customers see plain text from the text QR, not a designed page
- Dense codes need large print; always test with a real phone (computer decode ≠ phone scan)
- Designed live menu page that updates without reprinting still needs hosting (not included)

## Third-party
See `docs/SOURCES.md` and `docs/LICENCES.md` (QRCode.js, MIT).

## Money (suggested later; not listed)
One-time app ~USD 29–49, or later hosted plan ~USD 9–15/mo — only after hosting path and phone-scan proof are ready.
