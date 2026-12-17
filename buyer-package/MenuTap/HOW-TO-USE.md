# MenuTap — How to use / 使用說明

MenuTap is a **local browser app**. You open it on your computer; your menu stays in that browser until you export a backup. No account and no website are required for the text QR or the menu picture.

MenuTap 係喺電腦瀏覽器開嘅本機應用。餐牌資料存喺呢個瀏覽器；唔使開帳戶。用「餐牌文字二維碼」或者「餐牌圖片」唔使有網站。

---

## Two things to know first / 首先要知道兩件事

> **1. The QR code shows the menu as text.** When a customer scans the table-card QR, the menu appears as **plain text** on their phone. It does not open a website or a designed menu page.
>
> **二維碼顯示嘅係文字餐牌。** 客人掃枱卡上嘅二維碼，手機只會顯示**純文字**餐牌，唔會打開網站或設計好嘅餐牌頁。

> **2. Print the table card again after every menu change.** The QR holds the menu itself. If you change a dish, price or sold-out mark, download the QR again and **print the card again**. Cards printed before the change still show the old menu.
>
> **每次改完餐牌，都要重新列印枱卡。** 二維碼本身載有餐牌內容。改咗菜式、價錢或售罄標記之後，要重新下載二維碼，並**重新列印枱卡**。改之前印嘅枱卡仍然顯示舊餐牌。

---

## Open the app / 打開

1. Unzip the MenuTap folder (right-click the zip file and choose "Extract" / 解壓縮).
2. Open the `app` folder.
3. **Double-click `index.html`.** It opens in your web browser (Chrome, Edge or Safari). You do not need a terminal.

If the table-card print window does not open, your browser may be blocking pop-ups. Allow pop-ups for this page, then click **Print table card with menu QR** again.

（可選）識用終端機嘅話，亦可以喺 `app` 資料夾行 `python3 -m http.server 8794`，再開 http://127.0.0.1:8794/ 。一般唔需要。

---

## Owner path (first open → table card) / 店主流程

1. **Menu tab** — The sample shop is Harbour Café (with Chinese 凍檸茶 and sold-out drinks). Edit categories and dishes, or build your own. Use **Sold out / 售罄** when an item runs out.
2. **Shop tab** — Set shop name, tagline, currency, theme. Save shop.
3. Still on **Shop** → **QR code that contains the menu**:
   - Leave "Automatic" unless you need a shorter version.
   - Click **Download menu-text QR** and/or **Print table card with menu QR**.
4. Print the A6 card (print at **100% / actual size**, not "fit to page", so the QR stays large). The QR on the card is about 8 cm wide. Put the card on the table.
5. **Scan with a real phone** before guests arrive. Checking on a computer is not a phone test.
6. **Every time the menu changes:** make the QR again and **print the table card again**.
7. **Export tab** — Export project JSON and keep that file safe.

Optional: download the **menu picture (PNG)** to send on WhatsApp or post online. Download it again after changes.

Optional (needs hosting you arrange): download the menu HTML, upload it somewhere, paste the web address on the Shop tab, then print the **link QR** table card. Hosting is **not** included.

---

## What the text QR and menu picture can / cannot do

**Can**

- Share a menu without a website (text QR or picture)
- Chinese text, sold-out and spicy marks
- Print a bilingual A6 table card ("Scan to read our menu / 掃碼睇餐牌") with a large black-on-white QR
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

This product is a downloadable local tool. It does not include hosting, custom domain, ordering, or multi-device sync.
