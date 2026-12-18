/* MenuTap — digital QR menu for cafés and small restaurants (runs in your browser) */
(function () {
  const STORE = "menutap.v1";
  const $ = (s, el = document) => el.querySelector(s);
  const uid = () => "i_" + Math.random().toString(36).slice(2, 9);

  const DEFAULT = {
    shopName: "Harbour Café",
    tagline: "All-day brunch · 全日早午餐",
    currency: "HK$",
    theme: "teal",
    categories: [
      {
        id: "c1",
        name: "Brunch",
        items: [
          { id: "i1", name: "Eggs Benedict", desc: "Poached eggs, hollandaise, English muffin", price: "118", allergens: "egg, gluten, dairy", soldOut: false, spicy: false },
          { id: "i2", name: "Avocado Toast", desc: "Sourdough, chilli flakes, lemon", price: "88", allergens: "gluten", soldOut: false, spicy: true }
        ]
      },
      {
        id: "c2",
        name: "Drinks",
        items: [
          { id: "i3", name: "Flat White", desc: "Double shot", price: "42", allergens: "dairy", soldOut: true, spicy: false },
          { id: "i4", name: "Yuzu Soda", desc: "Sparkling, house yuzu", price: "48", allergens: "", soldOut: true, spicy: false },
          { id: "i5", name: "凍檸茶", desc: "香港茶餐廳經典，少甜 檸茶走甜都得", price: "32", allergens: "", soldOut: false, spicy: false }
        ]
      }
    ]
  };

  const THEMES = {
    teal: { hero: "linear-gradient(160deg,#12202e,#0d3b36)", price: "#0d7a6f" },
    ink: { hero: "linear-gradient(160deg,#1a1a1a,#333)", price: "#111" },
    rose: { hero: "linear-gradient(160deg,#3a1520,#7a3048)", price: "#a13d5c" }
  };

  function sanitizeState(parsed) {
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.categories)) return null;
    parsed.categories = parsed.categories.filter(c => c && typeof c === "object").map(c => ({
      id: String(c.id || uid()), name: String(c.name ?? "Category"),
      items: (Array.isArray(c.items) ? c.items : []).filter(it => it && typeof it === "object").map(it => ({
        id: String(it.id || uid()), name: String(it.name ?? "Untitled"), desc: String(it.desc ?? ""),
        price: String(it.price ?? "0"), allergens: String(it.allergens ?? ""),
        spicy: !!it.spicy, soldOut: !!it.soldOut
      }))
    }));
    if (!parsed.categories.length) parsed.categories = structuredClone(DEFAULT.categories);
    if (typeof parsed.shopName !== "string" || !parsed.shopName) parsed.shopName = "My café";
    if (typeof parsed.tagline !== "string") parsed.tagline = "";
    if (typeof parsed.currency !== "string" || !parsed.currency) parsed.currency = "HK$";
    if (!THEMES[parsed.theme]) parsed.theme = "teal";
    if (typeof parsed.publicUrl !== "string") parsed.publicUrl = "";
    if (typeof parsed.textQrPrinted !== "string") delete parsed.textQrPrinted;
    return parsed;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) { const clean = sanitizeState(JSON.parse(raw)); if (clean) return clean; }
    } catch (_) {}
    return structuredClone(DEFAULT);
  }

  let state = load();
  let tab = "menu";
  let editItem = null; // { catId, itemId } or null for new
  let editCatId = state.categories[0]?.id || null;

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(state));
      toast("Saved on this browser");
    } catch (_) {
      toast("Could not save in this browser — export a JSON backup now");
    }
  }

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 1800);
  }

  function money(v) {
    const n = Number(v);
    if (Number.isFinite(n)) return state.currency + (Number.isInteger(n) ? String(n) : n.toFixed(2));
    return state.currency + v;
  }

  function renderPhone() {
    const theme = THEMES[state.theme] || THEMES.teal;
    const cats = state.categories.map(cat => {
      const items = cat.items.map(it => `
        <div class="menu-item ${it.soldOut ? "sold" : ""}">
          <div>
            <div class="name">${esc(it.name)}${it.spicy ? " 🌶️" : ""}${it.soldOut ? " · sold out 售罄" : ""}</div>
            ${it.desc ? `<div class="desc">${esc(it.desc)}</div>` : ""}
            ${it.allergens ? `<div class="desc">Allergens: ${esc(it.allergens)}</div>` : ""}
          </div>
          <div class="price" style="color:${theme.price}">${esc(money(it.price))}</div>
        </div>`).join("");
      return `<div class="menu-cat">${esc(cat.name)}</div>${items}`;
    }).join("");
    return `
      <div class="menu-hero" style="background:${theme.hero}">
        <h3>${esc(state.shopName)}</h3>
        <p>${esc(state.tagline || "")}</p>
      </div>
      ${cats || '<p style="padding:16px;color:#888">Add categories and dishes.</p>'}`;
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  }

  function buildPublicHtml() {
    const theme = THEMES[state.theme] || THEMES.teal;
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${esc(state.shopName)} — Menu</title>
<style>
body{margin:0;font-family:system-ui,sans-serif;background:#f7f8fa;color:#111}
.wrap{max-width:480px;margin:0 auto;background:#fff;min-height:100vh;box-shadow:0 0 40px rgba(0,0,0,.06)}
.hero{padding:28px 20px 18px;background:${theme.hero};color:#fff}
.hero h1{margin:0 0 6px;font-size:24px}.hero p{margin:0;opacity:.9;font-size:14px}
.cat{padding:16px 20px 4px;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#6b7c8d}
.item{padding:12px 20px;border-bottom:1px solid #eef1f5;display:grid;grid-template-columns:1fr auto;gap:10px}
.item.sold .name{text-decoration:line-through;color:#999}
.name{font-weight:600}.desc{font-size:13px;color:#667788;margin-top:3px}
.price{font-weight:700;color:${theme.price}}
.foot{padding:20px;text-align:center;color:#99a;font-size:12px}
</style></head><body><div class="wrap">
<div class="hero"><h1>${esc(state.shopName)}</h1><p>${esc(state.tagline || "")}</p></div>
${state.categories.map(cat => `<div class="cat">${esc(cat.name)}</div>` + cat.items.map(it => `
<div class="item ${it.soldOut ? "sold" : ""}"><div><div class="name">${esc(it.name)}${it.spicy ? " 🌶️" : ""}${it.soldOut ? " · sold out 售罄" : ""}</div>
${it.desc ? `<div class="desc">${esc(it.desc)}</div>` : ""}${it.allergens ? `<div class="desc">Allergens: ${esc(it.allergens)}</div>` : ""}
</div><div class="price">${esc(money(it.price))}</div></div>`).join("")).join("")}
<div class="foot">Updated with MenuTap · prices may change</div>
</div></body></html>`;
  }

  function downloadMenu() {
    const blob = new Blob([buildPublicHtml()], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = fileBase() + "-menu.html";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("Menu HTML downloaded");
  }

  function openLive() {
    const w = window.open("", "_blank");
    if (!w) { toast("Pop-up blocked"); return; }
    w.document.write(buildPublicHtml());
    w.document.close();
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "menutap-project.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importJson(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed || !Array.isArray(parsed.categories)) throw new Error("bad");
        if (!confirm("Replace the menu on this browser with the imported file? Export a backup first if you want to keep the current one.")) return;
        const clean = sanitizeState(parsed);
        if (!clean) throw new Error("bad");
        state = clean;
        editCatId = state.categories[0]?.id || null;
        save();
        render();
      } catch {
        toast("Invalid JSON");
      }
    };
    reader.readAsText(file);
  }

  function normalizeUrl(raw) {
    let u = String(raw || "").trim();
    if (!u) return "";
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    try {
      const parsed = new URL(u);
      if (!/^https?:$/.test(parsed.protocol) || !parsed.hostname.includes(".")) return "";
      return parsed.href;
    } catch (_) {
      return "";
    }
  }


  // ---------- No-hosting publish: QR that carries the menu text, and menu image ----------
  const QR_LIMITS = { L: 2950, M: 2328 }; // byte-mode payload the bundled QR library accepts (checked empirically)

  function utf8Bytes(str) {
    // Bundled qrcode.min.js was patched to stop prepending a UTF-8 BOM; count real UTF-8 bytes only.
    return new TextEncoder().encode(str).length;
  }

  function oneLine(v) {
    return String(v ?? "").replace(/\s+/g, " ").trim();
  }

  // The bundled QR library encodes UTF-16 surrogate halves separately, so emoji
  // (astral-plane characters) would scan as broken text. Drop them from QR text only.
  function qrLine(v) {
    return oneLine(v).replace(/[\uD800-\uDFFF\uFE0F]/g, "").replace(/\s+/g, " ").trim();
  }

  // Builds the plain text a customer sees after scanning. mode: "full" | "short" | "names"
  function buildMenuText(mode) {
    const out = [];
    out.push(qrLine(state.shopName) || "Menu");
    if (qrLine(state.tagline)) out.push(qrLine(state.tagline));
    let dishes = 0;
    state.categories.forEach(cat => {
      if (!cat.items.length) return;
      out.push("");
      out.push("■ " + qrLine(cat.name));
      cat.items.forEach(it => {
        dishes++;
        let line = qrLine(it.name) + (it.spicy ? " (spicy 辣)" : "") + "  " + money(it.price);
        if (it.soldOut) line += "  [SOLD OUT 售罄]";
        out.push(line);
        if (mode === "full" && qrLine(it.desc)) out.push("  " + qrLine(it.desc));
        if (mode !== "names" && qrLine(it.allergens)) out.push("  Allergens 致敏原: " + qrLine(it.allergens));
      });
    });
    if (!dishes) out.push("", "(No dishes yet)");
    return out.join("\n");
  }

  const TEXT_MODES = [
    { mode: "full", label: "Full: names, prices, descriptions, allergens" },
    { mode: "short", label: "Shorter: no descriptions" },
    { mode: "names", label: "Shortest: names, prices, sold-out only" }
  ];
  let textQrChoice = "auto";

  function textQrPlan() {
    const plans = TEXT_MODES.map(m => {
      const text = buildMenuText(m.mode);
      const bytes = utf8Bytes(text);
      const level = bytes <= QR_LIMITS.M ? "M" : bytes <= QR_LIMITS.L ? "L" : null;
      return { ...m, text, bytes, level };
    });
    let chosen = null;
    if (textQrChoice === "auto") chosen = plans.find(p => p.level) || null;
    else chosen = plans.find(p => p.mode === textQrChoice) || null;
    return { plans, chosen };
  }

  function hashText(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return h.toString(36) + ":" + str.length;
  }

  // Render a QR into a detached element and return a PNG data URL with a white quiet zone.
  function makeQrPng(text, level, size) {
    const holder = document.createElement("div");
    holder.style.cssText = "position:fixed;left:-9999px;top:0";
    document.body.appendChild(holder);
    try {
      // eslint-disable-next-line no-undef
      new QRCode(holder, { text, width: size, height: size, correctLevel: QRCode.CorrectLevel[level] });
      const src = holder.querySelector("canvas");
      const img = holder.querySelector("img");
      const w = size;
      const quiet = Math.round(w * 0.06) + 8;
      const c = document.createElement("canvas");
      c.width = w + quiet * 2;
      c.height = w + quiet * 2;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.imageSmoothingEnabled = false;
      if (src && src.width) ctx.drawImage(src, quiet, quiet, w, w);
      else if (img) ctx.drawImage(img, quiet, quiet, w, w);
      else return "";
      return c.toDataURL("image/png");
    } catch (e) {
      return "";
    } finally {
      holder.remove();
    }
  }

  function fileBase() {
    return (state.shopName || "menu").trim().replace(/\s+/g, "-").toLowerCase().replace(/[\\/:*?"<>|]/g, "") || "menu";
  }

  function downloadDataUrl(dataUrl, filename) {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function renderTextQr() {
    const box = $("#textQrBox");
    if (!box) return;
    const { plans, chosen } = textQrPlan();
    const status = $("#textQrStatus");
    const sel = $("#textQrMode");
    if (sel) sel.value = textQrChoice;
    const full = plans[0];
    let msg = "";
    let cls = "ok";
    if (!chosen || !chosen.level) {
      box.style.display = "none";
      box.innerHTML = "";
      cls = "warn";
      const smallest = plans[2];
      if (chosen && !chosen.level) {
        msg = `This version is too long for one QR code: ${chosen.bytes.toLocaleString()} bytes, limit about ${QR_LIMITS.L.toLocaleString()} (Chinese characters count 3 bytes each). `;
      } else {
        msg = `This menu is too long for one QR code, even with only names and prices: ${smallest.bytes.toLocaleString()} bytes, limit about ${QR_LIMITS.L.toLocaleString()} (Chinese characters count 3 bytes each). `;
      }
      const shorterFits = plans.find(p => p.level && chosen && plans.indexOf(p) > plans.indexOf(chosen));
      msg += shorterFits
        ? `Choose “${shorterFits.label}” below, or shorten dish names, or use the menu picture or a hosted link instead.`
        : "Shorten dish or category names, remove dishes, or use the menu picture or a hosted link instead. Nothing has been cut from the menu.";
      status.className = "notice " + cls;
      status.textContent = msg;
      $("#textQrText").textContent = (chosen || smallest).text;
      setTextQrButtons(false);
      renderReprintNote(null);
      return;
    }
    const png = makeQrPng(chosen.text, chosen.level, 640);
    box.style.display = "";
    box.innerHTML = png ? `<img src="${png}" alt="QR code containing the menu text" style="width:260px;height:260px"/>` : "QR could not be made";
    const idx = plans.indexOf(chosen);
    if (textQrChoice === "auto" && idx > 0) {
      cls = "warn";
      msg = `The full menu is too long for one QR code (${full.bytes.toLocaleString()} bytes, limit about ${QR_LIMITS.L.toLocaleString()}). `;
      msg += idx === 1
        ? "This QR leaves out dish descriptions, but keeps names, prices, sold-out marks and allergens. "
        : "This QR leaves out dish descriptions and allergens, but keeps names, prices and sold-out marks. ";
      msg += "To include everything, shorten descriptions or use the menu picture or a hosted link.";
    } else {
      msg = `${chosen.label}. ${chosen.bytes.toLocaleString()} of about ${QR_LIMITS.L.toLocaleString()} bytes used.`;
      if (chosen.bytes > 1200) msg += " This QR is dense: print it at least 6 cm wide and test it with a phone before using it.";
    }
    status.className = "notice " + cls;
    status.textContent = msg;
    $("#textQrText").textContent = chosen.text;
    setTextQrButtons(!!png);
    renderReprintNote(chosen);
  }

  function setTextQrButtons(on) {
    ["#dlTextQr", "#printTextCard"].forEach(id => { const b = $(id); if (b) b.disabled = !on; });
  }

  function renderReprintNote(chosen) {
    const el = $("#reprintNote");
    if (!el) return;
    if (!state.textQrPrinted) { el.textContent = ""; el.className = "hint"; return; }
    const current = chosen ? hashText(chosen.text) + "|" + chosen.mode : "";
    if (chosen && state.textQrPrinted === current) {
      el.className = "hint";
      el.textContent = "The last menu-text QR you downloaded or printed matches the current menu.";
    } else {
      el.className = "notice warn";
      el.textContent = "The menu changed since you last downloaded or printed the menu-text QR. Download it again and reprint the table card, or customers will see the old menu.";
    }
  }

  function currentTextQr() {
    const { chosen } = textQrPlan();
    if (!chosen || !chosen.level) return null;
    const png = makeQrPng(chosen.text, chosen.level, 1000);
    return png ? { ...chosen, png } : null;
  }

  function markTextQrPrinted(q) {
    state.textQrPrinted = hashText(q.text) + "|" + q.mode;
    localStorage.setItem(STORE, JSON.stringify(state));
  }

  function downloadTextQr() {
    const q = currentTextQr();
    if (!q) { toast("The menu is too long for one QR code"); return; }
    downloadDataUrl(q.png, fileBase() + "-menu-text-qr.png");
    markTextQrPrinted(q);
    renderReprintNote(q);
    toast("Menu-text QR downloaded");
  }

  function printTextCard() {
    const q = currentTextQr();
    if (!q) { toast("The menu is too long for one QR code"); return; }
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/>
<title>${esc(state.shopName)} — menu QR table card</title>
<style>
@page { size: 105mm 148mm; margin: 0; }
html,body{margin:0;padding:0;background:#fff;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:system-ui,"Noto Sans CJK HK","PingFang HK",sans-serif}
.card{width:105mm;height:148mm;margin:8mm auto;background:#fff;color:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:4mm 5mm;box-sizing:border-box;border:1px solid #bbb}
.shop{margin:0;font-size:21pt;font-weight:800;line-height:1.15;color:#000;max-width:95mm;overflow-wrap:anywhere}
.tag{margin:1.5mm 0 0;color:#000;font-size:11pt;font-weight:600}
img.qr{display:block;width:80mm;height:80mm;margin:2.5mm 0 0;image-rendering:pixelated;image-rendering:crisp-edges}
.scan{margin-top:2.5mm;font-size:16pt;font-weight:800;line-height:1.25;color:#000}
.note{margin-top:2mm;font-size:10pt;font-weight:600;color:#000;line-height:1.35}
@media print{body{background:#fff}.card{margin:0;border:0}}
</style></head><body><div class="card">
<div class="shop">${esc(state.shopName)}</div>
${state.tagline ? `<div class="tag">${esc(state.tagline)}</div>` : ""}
<img class="qr" src="${q.png}" alt="QR code containing the menu"/>
<div class="scan">Scan to read our menu<br/>掃碼睇餐牌</div>
<div class="note">Point your phone camera at the QR code.<br/>The menu appears as text on your phone.<br/>用手機相機掃描，餐牌會以文字顯示。</div>
</div><script>window.onload=()=>setTimeout(()=>window.print(),400)</script></body></html>`;
    const w = window.open("", "_blank");
    if (!w) { toast("Pop-up blocked. Allow pop-ups for this page to print the card."); return; }
    w.document.write(html);
    w.document.close();
    markTextQrPrinted(q);
    renderReprintNote(q);
  }

  // ---------- Menu picture (PNG) ----------
  const THEME_COLORS = {
    teal: { top: "#12202e", bottom: "#0d3b36", price: "#0d7a6f" },
    ink: { top: "#1a1a1a", bottom: "#333333", price: "#111111" },
    rose: { top: "#3a1520", bottom: "#7a3048", price: "#a13d5c" }
  };
  const PIC_FONT = 'system-ui, -apple-system, "Segoe UI", "Noto Sans CJK HK", "Noto Sans CJK TC", "PingFang HK", "Microsoft JhengHei", sans-serif';

  function wrapText(ctx, text, maxWidth) {
    const words = String(text).split(/(\s+)/);
    const lines = [];
    let line = "";
    const pushLong = (chunk) => {
      // break long runs (e.g. Chinese without spaces) character by character
      for (const ch of chunk) {
        if (ctx.measureText(line + ch).width > maxWidth && line) { lines.push(line); line = ""; }
        line += ch;
      }
    };
    for (const w of words) {
      if (!w) continue;
      if (ctx.measureText(line + w).width <= maxWidth) { line += w; continue; }
      if (line.trim()) { lines.push(line.trimEnd()); line = ""; }
      if (/^\s+$/.test(w)) continue;
      if (ctx.measureText(w).width <= maxWidth) line = w;
      else pushLong(w);
    }
    if (line.trim()) lines.push(line.trimEnd());
    return lines.length ? lines : [""];
  }

  function buildMenuPicture() {
    const W = 1080, PAD = 64;
    const col = THEME_COLORS[state.theme] || THEME_COLORS.teal;
    const measure = document.createElement("canvas").getContext("2d");
    const blocks = [];
    // header
    measure.font = `700 64px ${PIC_FONT}`;
    const nameLines = wrapText(measure, oneLine(state.shopName) || "Menu", W - PAD * 2);
    measure.font = `400 32px ${PIC_FONT}`;
    const tagLines = oneLine(state.tagline) ? wrapText(measure, oneLine(state.tagline), W - PAD * 2) : [];
    let headerH = 72 + nameLines.length * 78 + tagLines.length * 44 + 40;
    let y = headerH;
    const contentW = W - PAD * 2;
    state.categories.forEach(cat => {
      if (!cat.items.length) return;
      y += 36;
      blocks.push({ type: "cat", y, text: oneLine(cat.name) });
      y += 64;
      cat.items.forEach(it => {
        const price = money(it.price);
        measure.font = `700 34px ${PIC_FONT}`;
        const priceW = measure.measureText(price).width;
        measure.font = `600 38px ${PIC_FONT}`;
        const sold = it.soldOut ? "  · sold out 售罄" : "";
        const title = oneLine(it.name) + (it.spicy ? " 🌶" : "") + sold;
        const titleLines = wrapText(measure, title, contentW - priceW - 40);
        measure.font = `400 30px ${PIC_FONT}`;
        const descLines = oneLine(it.desc) ? wrapText(measure, oneLine(it.desc), contentW - priceW - 40) : [];
        const algLines = oneLine(it.allergens) ? wrapText(measure, "Allergens 致敏原: " + oneLine(it.allergens), contentW - priceW - 40) : [];
        const top = y + 26;
        const h = titleLines.length * 48 + descLines.length * 40 + algLines.length * 40 + 44;
        blocks.push({ type: "item", y: top, titleLines, descLines, algLines, price, soldOut: !!it.soldOut });
        y = top + h;
        blocks.push({ type: "line", y });
      });
    });
    if (!blocks.length) { blocks.push({ type: "empty", y: y + 60 }); y += 120; }
    const footY = y + 70;
    const H = Math.ceil(footY + 50);

    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, W, headerH);
    g.addColorStop(0, col.top); g.addColorStop(1, col.bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, headerH);
    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "top";
    let hy = 64;
    ctx.font = `700 64px ${PIC_FONT}`;
    nameLines.forEach(l => { ctx.fillText(l, PAD, hy); hy += 78; });
    ctx.font = `400 32px ${PIC_FONT}`;
    ctx.globalAlpha = 0.9;
    tagLines.forEach(l => { ctx.fillText(l, PAD, hy + 6); hy += 44; });
    ctx.globalAlpha = 1;

    blocks.forEach(b => {
      if (b.type === "cat") {
        ctx.fillStyle = "#5b6b7c";
        ctx.font = `700 30px ${PIC_FONT}`;
        ctx.fillText(b.text.toUpperCase(), PAD, b.y);
      } else if (b.type === "item") {
        let ty = b.y;
        ctx.font = `700 34px ${PIC_FONT}`;
        ctx.fillStyle = b.soldOut ? "#999999" : col.price;
        ctx.textAlign = "right";
        ctx.fillText(b.price, W - PAD, ty + 2);
        ctx.textAlign = "left";
        ctx.font = `600 38px ${PIC_FONT}`;
        ctx.fillStyle = b.soldOut ? "#999999" : "#111111";
        b.titleLines.forEach(l => {
          ctx.fillText(l, PAD, ty);
          if (b.soldOut) {
            const w = ctx.measureText(l).width;
            ctx.fillRect(PAD, ty + 22, w, 3);
          }
          ty += 48;
        });
        ctx.font = `400 30px ${PIC_FONT}`;
        ctx.fillStyle = "#667788";
        b.descLines.forEach(l => { ctx.fillText(l, PAD, ty + 2); ty += 40; });
        b.algLines.forEach(l => { ctx.fillText(l, PAD, ty + 2); ty += 40; });
      } else if (b.type === "line") {
        ctx.fillStyle = "#e6eaf0";
        ctx.fillRect(PAD, b.y, contentW, 2);
      } else if (b.type === "empty") {
        ctx.fillStyle = "#888888";
        ctx.font = `400 34px ${PIC_FONT}`;
        ctx.fillText("Add categories and dishes.", PAD, b.y);
      }
    });
    ctx.fillStyle = "#99a3ad";
    ctx.font = `400 26px ${PIC_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("Prices may change · 價錢或會更改", W / 2, footY);
    ctx.textAlign = "left";
    return c;
  }

  function downloadMenuPicture() {
    const c = buildMenuPicture();
    c.toBlob(blob => {
      if (!blob) { toast("Could not make the picture"); return; }
      const url = URL.createObjectURL(blob);
      downloadDataUrl(url, fileBase() + "-menu.png");
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast("Menu picture downloaded");
    }, "image/png");
  }

  function renderQr() {
    const box = $("#qrbox");
    if (!box) return;
    box.innerHTML = "";
    const url = normalizeUrl(state.publicUrl);
    const status = $("#qrStatus");
    if (!url) {
      box.style.display = "none";
      if (status) status.textContent = state.publicUrl
        ? "That does not look like a web address. Example: https://yourshop.example/menu"
        : "No QR yet. Upload the downloaded menu page, then paste its web address above.";
      return;
    }
    box.style.display = "";
    try {
      // qrcodejs API: new QRCode(el, { text, width, height })
      // eslint-disable-next-line no-undef
      new QRCode(box, { text: url, width: 220, height: 220, correctLevel: QRCode.CorrectLevel.M });
      if (status) status.textContent = "This QR opens " + url;
    } catch (e) {
      box.textContent = "QR library failed to load";
    }
  }

  function qrImageData() {
    const box = $("#qrbox");
    if (!box) return "";
    const canvas = box.querySelector("canvas");
    if (canvas) return canvas.toDataURL("image/png");
    const img = box.querySelector("img");
    return img ? img.src : "";
  }

  function downloadQr() {
    const url = normalizeUrl(state.publicUrl);
    const data = qrImageData();
    if (!url || !data) { toast("Add the menu web address first"); return; }
    downloadDataUrl(makeQrPng(url, "M", 800) || data, fileBase() + "-link-qr.png");
    toast("QR image downloaded");
  }

  function downloadTableCard() {
    const url = normalizeUrl(state.publicUrl);
    const data = qrImageData();
    if (!url || !data) { toast("Add the menu web address first"); return; }
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/>
<title>${esc(state.shopName)} — table card</title>
<style>
@page { size: 105mm 148mm; margin: 0; }
body{margin:0;font-family:system-ui,sans-serif;background:#eee}
.card{width:105mm;height:148mm;margin:10mm auto;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:10mm;box-sizing:border-box;border:1px solid #ddd}
h1{margin:0 0 4mm;font-size:22pt}
p{margin:0 0 6mm;color:#555;font-size:11pt}
img{width:62mm;height:62mm}
.scan{margin-top:6mm;font-size:14pt;font-weight:700}
.url{margin-top:2mm;font-size:8pt;color:#777;word-break:break-all}
@media print{body{background:#fff}.card{margin:0;border:0}}
</style></head><body><div class="card">
<h1>${esc(state.shopName)}</h1>
${state.tagline ? `<p>${esc(state.tagline)}</p>` : ""}
<img src="${makeQrPng(url, "M", 800) || data}" alt="QR code"/>
<div class="scan">Scan to view menu<br/>掃碼睇餐牌</div>
<div class="url">${esc(url)}</div>
</div><script>window.onload=()=>setTimeout(()=>window.print(),300)</script></body></html>`;
    const w = window.open("", "_blank");
    if (!w) { toast("Pop-up blocked"); return; }
    w.document.write(html);
    w.document.close();
  }

  function renderEditor() {
    if (tab === "shop") {
      return `
        <div class="card">
          <h2>Shop</h2>
          <label>Name</label><input id="shopName" value="${esc(state.shopName)}" />
          <label>Tagline</label><input id="tagline" value="${esc(state.tagline)}" />
          <div class="row">
            <div><label>Currency</label><input id="currency" value="${esc(state.currency)}" /></div>
            <div><label>Theme</label>
              <select id="theme">
                ${Object.keys(THEMES).map(k => `<option value="${k}" ${state.theme===k?"selected":""}>${{teal:"Teal",ink:"Black",rose:"Rose"}[k] || k}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="actions" style="margin-top:12px">
            <button type="button" id="saveShop">Save shop</button>
          </div>
        </div>
        <div class="card">
          <h2>Share your menu — no website needed</h2>
          <p class="hint">Two ways to give customers your menu without uploading anything.</p>
          <h3 class="sub">1. QR code that contains the menu</h3>
          <p class="hint"><strong>The QR code shows the menu as text.</strong> Customers point their phone camera at it and the menu appears as plain text on their phone. No website needed. 二維碼顯示嘅係文字餐牌。</p>
          <label for="textQrMode">What the QR shows</label>
          <select id="textQrMode">
            <option value="auto">Automatic (as much as fits)</option>
            ${TEXT_MODES.map(m => `<option value="${m.mode}">${m.label}</option>`).join("")}
          </select>
          <div id="textQrBox" class="qrframe" style="margin-top:12px"></div>
          <p id="textQrStatus" class="notice" style="margin-top:8px"></p>
          <div class="actions" style="margin-top:10px">
            <button type="button" class="ghost" id="dlTextQr">Download menu-text QR</button>
            <button type="button" id="printTextCard">Print table card with menu QR</button>
          </div>
          <p class="notice warn" style="margin-top:10px"><strong>Print the table card again after every menu change.</strong> This QR holds the menu itself, so when you change a dish, price or sold-out mark, download it again and reprint the card. (A QR that opens a web link works differently: that one stays the same.)</p>
          <p id="reprintNote" class="hint" style="margin-top:6px"></p>
          <details style="margin-top:8px"><summary class="hint">See the exact text customers will see</summary><pre id="textQrText" class="textpreview"></pre></details>

          <h3 class="sub">2. Menu picture</h3>
          <p class="hint">Download the menu as a picture (PNG) to send on WhatsApp or post online. Download it again after changes.</p>
          <div class="picframe"><img id="menuPicPreview" alt="Menu picture preview"/></div>
          <div class="actions" style="margin-top:10px">
            <button type="button" class="ghost" id="dlMenuPic">Download menu picture (PNG)</button>
          </div>
        </div>
        <div class="card">
          <h2>QR code that opens a web link (needs hosting)</h2>
          <p class="hint">Use this only if you have uploaded the menu page somewhere online. The printed QR stays the same when the menu changes; you re-upload the page to the same address.</p>
          <label>Menu web address (after you upload the menu page)</label>
          <input id="publicUrl" type="url" inputmode="url" placeholder="https://yourshop.example/menu" value="${esc(state.publicUrl || "")}" />
          <div class="actions" style="margin-top:10px">
            <button type="button" id="saveUrl">Make link QR</button>
          </div>
          <div id="qrbox" style="margin-top:12px"></div>
          <p class="hint" id="qrStatus" style="margin-top:8px"></p>
          <div class="actions" style="margin-top:10px">
            <button type="button" class="ghost" id="dlQr">Download link QR image</button>
            <button type="button" class="ghost" id="dlCard">Printable table card (link QR)</button>
          </div>
        </div>`;
    }

    if (tab === "export") {
      return `
        <div class="card">
          <h2>Ways to share your menu / 分享餐牌</h2>
          <p class="hint"><strong>No website needed / 唔使網站</strong><br/>A. Shop tab → “QR code that contains the menu”: download the QR or print its table card. Customers scan it and read the menu as text. Reprint after every menu change. Long menus may not fit.<br/>B. Shop tab → “Menu picture”: download a PNG and send it on WhatsApp or post it. Download again after changes.</p>
          <p class="hint" style="margin-top:8px"><strong>With a website (needs hosting you arrange) / 要用網站（要自己搵寄存）</strong><br/>1. Download the menu HTML.<br/>2. Upload it to a static host (GitHub Pages, Netlify Drop, Cloudflare Pages, your own domain). Hosting is <strong>not</strong> included with MenuTap.<br/>3. Copy the web address of the uploaded page and paste it on the Shop tab. MenuTap makes the QR there.<br/>4. Download the QR image or print the table card.<br/>5. When dishes or sold-out items change, edit here, download the menu HTML again, and upload it to the same address. The printed QR keeps working.</p>
          <div class="actions" style="margin-top:10px">
            <button type="button" id="dlMenu">Download menu page (HTML)</button>
            <button type="button" class="ghost" id="openLive">Preview as customer</button>
          </div>
        </div>
        <div class="card">
          <h2>What the text QR and menu picture can and cannot do</h2>
          <p class="hint"><strong>Can:</strong> let customers read the menu without a website (text QR or picture); mark sold-out and spicy; keep Chinese text; print an A6 bilingual table card; back up and restore your menu file.</p>
          <p class="hint" style="margin-top:6px"><strong>Cannot:</strong> update a printed text QR without reprinting; show a designed web page from the text QR (customers see plain text); fit unlimited menu length in one QR (~2,950 bytes at low error correction; Chinese is 3 bytes per character); sync across phones by itself; take orders or payments. A designed page that updates without reprinting still needs hosting you arrange — MenuTap does not include hosting.</p>
          <p class="hint" style="margin-top:6px">Always test the printed QR with a real phone before putting it on tables. Decoding on a computer is not the same as a phone camera scan.</p>
        </div>
        <div class="card">
          <h2>Backup / restore / 備份</h2>
          <p class="hint">Your menu is saved in this browser only. Export a JSON file after you finish editing, and keep that file safe. Import replaces the menu on this browser (you will be asked to confirm).</p>
          <div class="actions">
            <button type="button" class="ghost" id="exportJson">Export project JSON</button>
            <label class="btn ghost" style="display:inline-block">Import JSON<input type="file" id="importJson" accept="application/json" hidden /></label>
            <button type="button" class="ghost" id="resetSample">Reset to sample menu</button>
          </div>
        </div>`;
    }

    // menu tab
    const cat = state.categories.find(c => c.id === editCatId) || state.categories[0];
    const catOptions = state.categories.map(c => `<option value="${esc(c.id)}" ${c.id===cat?.id?"selected":""}>${esc(c.name)}</option>`).join("");
    const items = (cat?.items || []).map(it => `
      <div class="item-row ${it.soldOut ? "sold" : ""}" data-id="${esc(it.id)}">
        <div>
          <strong>${esc(it.name)}</strong>
          <div class="item-meta">${esc(money(it.price))} · ${esc(it.desc || "No description")}</div>
          <div class="chips">
            ${it.soldOut ? '<span class="chip">sold out 售罄</span>' : ""}
            ${it.spicy ? '<span class="chip">spicy</span>' : ""}
            ${it.allergens ? `<span class="chip">${esc(it.allergens)}</span>` : ""}
          </div>
        </div>
        <div class="stack">
          <button type="button" class="small ghost" data-edit="${esc(it.id)}">Edit</button>
          <button type="button" class="small ghost" data-toggle="${esc(it.id)}">${it.soldOut ? "Restock" : "Sold out"}</button>
          <button type="button" class="small danger" data-del="${esc(it.id)}">Delete</button>
        </div>
      </div>`).join("");

    return `
      <div class="card">
        <h2>Categories</h2>
        <div class="row">
          <select id="catSelect">${catOptions || "<option>No categories</option>"}</select>
          <button type="button" class="ghost" id="addCat">Add category</button>
          <button type="button" class="ghost" id="renCat">Rename</button>
          <button type="button" class="danger" id="delCat">Delete</button>
        </div>
      </div>
      <div class="card">
        <h2>Dishes in ${esc(cat?.name || "—")}</h2>
        <div class="stack">${items || '<p class="hint">No dishes yet.</p>'}</div>
        <div class="actions" style="margin-top:12px">
          <button type="button" id="addItem">Add dish</button>
        </div>
      </div>
      <div class="card" id="itemFormCard" style="${editItem ? "" : "display:none"}">
        <h2>${editItem?.itemId ? "Edit dish" : "New dish"}</h2>
        <label>Name</label><input id="itemName" />
        <label>Description</label><textarea id="itemDesc"></textarea>
        <div class="row">
          <div><label>Price</label><input id="itemPrice" /></div>
          <div><label>Allergens</label><input id="itemAllergens" placeholder="gluten, dairy" /></div>
        </div>
        <div class="row" style="margin-top:8px">
          <label style="display:flex;gap:8px;align-items:center;color:var(--text)"><input type="checkbox" id="itemSpicy" style="width:auto"/> Spicy</label>
          <label style="display:flex;gap:8px;align-items:center;color:var(--text)"><input type="checkbox" id="itemSold" style="width:auto"/> Sold out</label>
        </div>
        <div class="actions" style="margin-top:12px">
          <button type="button" id="saveItem">Save dish</button>
          <button type="button" class="ghost" id="cancelItem">Cancel</button>
        </div>
      </div>`;
  }

  function fillItemForm() {
    if (!editItem) return;
    const cat = state.categories.find(c => c.id === editItem.catId);
    const it = editItem.itemId ? cat?.items.find(x => x.id === editItem.itemId) : null;
    $("#itemName").value = it?.name || "";
    $("#itemDesc").value = it?.desc || "";
    $("#itemPrice").value = it?.price || "";
    $("#itemAllergens").value = it?.allergens || "";
    $("#itemSpicy").checked = !!it?.spicy;
    $("#itemSold").checked = !!it?.soldOut;
  }

  function bind() {
    $("#tabMenu")?.addEventListener("click", () => { tab = "menu"; editItem = null; render(); });
    $("#tabShop")?.addEventListener("click", () => { tab = "shop"; editItem = null; render(); });
    $("#tabExport")?.addEventListener("click", () => { tab = "export"; editItem = null; render(); });

    $("#saveShop")?.addEventListener("click", () => {
      state.shopName = $("#shopName").value.trim() || state.shopName;
      state.tagline = $("#tagline").value.trim();
      state.currency = $("#currency").value.trim() || "HK$";
      state.theme = $("#theme").value;
      save(); render();
    });

    $("#saveUrl")?.addEventListener("click", () => {
      const raw = $("#publicUrl").value.trim();
      const url = normalizeUrl(raw);
      if (raw && !url) {
        toast("Check the web address");
        renderQr();
        const st = $("#qrStatus");
        if (st) st.textContent = "That does not look like a web address. Example: https://yourshop.example/menu";
        $("#qrbox").style.display = "none";
        return;
      }
      state.publicUrl = url;
      save(); render();
    });
    $("#dlQr")?.addEventListener("click", downloadQr);
    $("#textQrMode")?.addEventListener("change", (e) => { textQrChoice = e.target.value; renderTextQr(); });
    $("#dlTextQr")?.addEventListener("click", downloadTextQr);
    $("#printTextCard")?.addEventListener("click", printTextCard);
    $("#dlMenuPic")?.addEventListener("click", downloadMenuPicture);
    $("#dlCard")?.addEventListener("click", downloadTableCard);

    $("#dlMenu")?.addEventListener("click", downloadMenu);
    $("#openLive")?.addEventListener("click", openLive);
    $("#exportJson")?.addEventListener("click", exportJson);
    $("#importJson")?.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      if (f) importJson(f);
    });
    $("#resetSample")?.addEventListener("click", () => {
      if (!confirm("Replace the menu on this browser with the Harbour Café sample? Export a backup first if you want to keep the current one.")) return;
      state = structuredClone(DEFAULT);
      delete state.textQrPrinted;
      editCatId = state.categories[0]?.id || null;
      editItem = null;
      save();
      render();
    });

    $("#catSelect")?.addEventListener("change", (e) => {
      editCatId = e.target.value;
      editItem = null;
      render();
    });
    $("#addCat")?.addEventListener("click", () => {
      const name = prompt("Category name", "Mains");
      if (!name) return;
      const id = uid();
      state.categories.push({ id, name: name.trim(), items: [] });
      editCatId = id;
      save(); render();
    });
    $("#renCat")?.addEventListener("click", () => {
      const cat = state.categories.find(c => c.id === editCatId);
      if (!cat) return;
      const name = prompt("Rename category", cat.name);
      if (!name) return;
      cat.name = name.trim();
      save(); render();
    });
    $("#delCat")?.addEventListener("click", () => {
      if (state.categories.length <= 1) { toast("Keep at least one category"); return; }
      if (!confirm("Delete this category and its dishes?")) return;
      state.categories = state.categories.filter(c => c.id !== editCatId);
      editCatId = state.categories[0].id;
      save(); render();
    });

    $("#addItem")?.addEventListener("click", () => {
      editItem = { catId: editCatId, itemId: null };
      render();
    });
    $("#cancelItem")?.addEventListener("click", () => { editItem = null; render(); });
    $("#saveItem")?.addEventListener("click", () => {
      const cat = state.categories.find(c => c.id === editItem.catId);
      if (!cat) return;
      const payload = {
        id: editItem.itemId || uid(),
        name: $("#itemName").value.trim() || "Untitled",
        desc: $("#itemDesc").value.trim(),
        price: $("#itemPrice").value.trim() || "0",
        allergens: $("#itemAllergens").value.trim(),
        spicy: $("#itemSpicy").checked,
        soldOut: $("#itemSold").checked
      };
      if (editItem.itemId) {
        const i = cat.items.findIndex(x => x.id === editItem.itemId);
        if (i >= 0) cat.items[i] = payload;
      } else cat.items.push(payload);
      editItem = null;
      save(); render();
    });

    document.querySelectorAll("[data-edit]").forEach(btn => {
      btn.addEventListener("click", () => {
        editItem = { catId: editCatId, itemId: btn.getAttribute("data-edit") };
        render();
      });
    });
    document.querySelectorAll("[data-toggle]").forEach(btn => {
      btn.addEventListener("click", () => {
        const cat = state.categories.find(c => c.id === editCatId);
        const it = cat?.items.find(x => x.id === btn.getAttribute("data-toggle"));
        if (!it) return;
        it.soldOut = !it.soldOut;
        save(); render();
      });
    });
    document.querySelectorAll("[data-del]").forEach(btn => {
      btn.addEventListener("click", () => {
        const cat = state.categories.find(c => c.id === editCatId);
        if (!cat) return;
        const victim = cat.items.find(x => x.id === btn.getAttribute("data-del"));
        if (!confirm(`Delete “${victim ? victim.name : "this dish"}”?`)) return;
        cat.items = cat.items.filter(x => x.id !== btn.getAttribute("data-del"));
        save(); render();
      });
    });
  }

  function render() {
    $("#app").innerHTML = `
      <aside class="sidebar">
        <h1>MenuTap</h1>
        <p class="tag">Digital QR menu · 數碼二維碼餐牌</p>
        <div class="tabs">
          <button type="button" id="tabMenu" class="${tab==="menu"?"active":""}">Menu</button>
          <button type="button" id="tabShop" class="${tab==="shop"?"active":""}">Shop</button>
          <button type="button" id="tabExport" class="${tab==="export"?"active":""}">Export</button>
        </div>
        <div class="card">
          <h2>How to start / 開始</h2>
          <p class="notice warn"><strong>The QR code shows the menu as text.</strong> Customers scan it and read the menu as plain text on their phone; it does not open a website. <strong>Print the table card again after every menu change</strong>, or customers will see the old menu.<br/>二維碼顯示嘅係文字餐牌；每次改完餐牌，都要重新列印枱卡。</p>
          <p class="hint">1. <strong>Menu</strong> — edit the sample (Harbour Café) or replace it with your dishes. Toggle “Sold out / 售罄” when something runs out.<br/>2. <strong>Shop</strong> — set your shop name, then download the <em>menu-text QR</em> or print the table card (no website needed). Or download the menu picture for WhatsApp.<br/>3. Print the card, put it on the table, and <strong>scan it with a real phone</strong> before guests arrive.<br/>4. <strong>Export</strong> — back up your menu as a JSON file. After any edit, remake and reprint the text QR / picture.</p>
        </div>
        <div class="card">
          <h2>Honest limits / 限制</h2>
          <p class="hint">Text QR &amp; menu picture must be remade after edits. QR size is limited. Customers see plain text, not a designed page. Hosting for a live web menu is not included.</p>
        </div>
      </aside>
      <main class="editor">${renderEditor()}</main>
      <section class="phone-wrap">
        <div class="phone"><div class="phone-inner" id="phone">${renderPhone()}</div></div>
        <div class="actions">
          <button type="button" class="ghost" id="openLiveTop">Preview as customer</button>
          <button type="button" id="dlTop">Download menu page</button>
        </div>
        <p class="hint">Customer view · updates when you save</p>
      </section>`;
    bind();
    $("#openLiveTop")?.addEventListener("click", openLive);
    $("#dlTop")?.addEventListener("click", downloadMenu);
    if (tab === "shop") {
      renderQr();
      renderTextQr();
      const pic = $("#menuPicPreview");
      if (pic) pic.src = buildMenuPicture().toDataURL("image/png");
    }
    if (editItem) fillItemForm();
  }

  render();
})();
