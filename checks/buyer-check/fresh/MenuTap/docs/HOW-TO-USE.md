# MenuTap — How to use / 使用說明

MenuTap is a **local browser app**. You open it on your computer; your menu stays in that browser until you export a backup. No account and no website are required for the text QR or the menu picture.

MenuTap 係喺電腦瀏覽器開嘅本機應用。餐牌資料存喺呢個瀏覽器；唔使開帳戶。用「餐牌文字二維碼」或者「餐牌圖片」唔使有網站。

---

## Open the app / 打開

1. Unzip the MenuTap folder.
2. Open the `app` folder.
3. Double-click `index.html`, **or** (recommended) open a terminal in `app` and run:

```bash
python3 -m http.server 8794
```

Then open http://127.0.0.1:8794/ in Chrome, Edge, or Safari.

有啲瀏覽器直接開 HTML 檔會限制下載／列印彈窗；用上面嘅本機伺服器最穩陣。

---

## Owner path (first open → table card) / 店主流程

1. **Menu tab** — The sample shop is Harbour Café (with Chinese 凍檸茶 and sold-out drinks). Edit categories and dishes, or build your own. Use **Sold out / 售罄** when an item runs out.
2. **Shop tab** — Set shop name, tagline, currency, theme. Save shop.
3. Still on **Shop** → **QR code that contains the menu**:
   - Leave “Automatic” unless you need a shorter version.
   - Click **Download menu-text QR** and/or **Print table card with menu QR**.
4. Print the A6 card (or the PNG). Put it on the table.
5. **Scan with a real phone** before guests arrive. Computer decode is not a phone test.
6. **Export tab** — Export project JSON and keep that file safe.

Optional: download the **menu picture (PNG)** to send on WhatsApp or post online.

Optional (needs hosting you arrange): download the menu HTML, upload it somewhere, paste the web address on the Shop tab, then print the **link QR** table card. Hosting is **not** included.

---

## What the text QR and menu picture can / cannot do

**Can**

- Share a menu without a website (text QR or picture)
- Chinese text, sold-out and spicy marks
- Print a bilingual A6 table card (“Scan to read our menu / 掃碼睇餐牌”)
- Back up and restore your menu (JSON)

**Cannot**

- Update a **printed** text QR without remaking and reprinting it
- Show a designed web page from the text QR (customers see **plain text**)
- Fit an unlimited menu in one QR (about **2,950 bytes** at low error correction; Chinese is **3 bytes** per character; medium correction holds less)
- Sync across devices by itself
- Take orders or payments
- Host a live designed menu page (that still needs hosting you arrange)

After any menu edit, remake the text QR / picture and reprint or resend.

---

## Backup / 備份

- **Export project JSON** — save your menu file.
- **Import JSON** — replaces the menu on this browser (asks for confirmation).
- **Reset to sample menu** — restores Harbour Café demo (asks for confirmation).

Data lives in browser `localStorage` key `menutap.v1` on this device only.

---

## Support note

This product is sold as a downloadable local tool. It does not include hosting, custom domain, ordering, or multi-device sync.
