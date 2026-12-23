// Tests for voice+text ordering embedded in the generated customer menu page
// (menutap/index.html menuPage()). Run: node test-generated-menu.js
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");
const { parseOrder, readback, merchantMenu, canConfirm, loadInbox, submitToInbox, ORDER_INBOX_KEY,
        buildOrder, normalizeWhatsappNumber, whatsappOrderText, buildWhatsappOrderUrl } =
  require("./voice-match.js");

let n = 0;
const t = (name, fn) => { fn(); n++; console.log("ok", name); };

const menutapDir = path.join(__dirname, "..");
const indexHtml = fs.readFileSync(path.join(menutapDir, "index.html"), "utf8");
const logicFile = fs.readFileSync(path.join(__dirname, "voice-match.js"), "utf8").trim();

// --- embedded logic is verbatim, no drift between builder and prototype ---
const block = indexHtml.match(/<script id="voice-logic">\n([\s\S]*?)\n<\/script>/);
t("builder embeds voice-match.js verbatim in #voice-logic", () => {
  assert.ok(block, "voice-logic block missing");
  assert.equal(block[1].trim(), logicFile);
});

// --- generate a customer page the way the builder does ---
function generatePage(S, previewHtml) {
  const src = indexHtml.slice(indexHtml.indexOf("function menuPage(){"),
                              indexHtml.indexOf("function downloadCard(){"));
  const esc = s => String(s ?? "").replace(/[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = sel => sel === "#preview" ? { innerHTML: previewHtml }
                   : sel === "#voice-logic" ? { textContent: block[1] } : null;
  const ctx = { $, esc, S, normalizeWhatsappNumber };
  vm.createContext(ctx);
  vm.runInContext(src + "\nthis.__page = menuPage();", ctx);
  return ctx.__page;
}

const S = {
  shop: "海港小館 Harbour Corner",
  cats: [
    { name: "粉麵 Noodles", items: [
      { n: "牛腩麵 Beef Brisket Noodles", p: 58, out: false, spicy: false, img: "data:image/jpeg;base64,AAAA" },
      { n: "是日餐湯 Soup of the Day", p: 48, out: true, spicy: false } ] },
    { name: "飲品 Drinks", items: [
      { n: "凍檸茶 Iced Lemon Tea", p: 32, out: false, spicy: false } ] },
  ],
};
const page = generatePage(S, "<h2>海港小館</h2><h3>粉麵 Noodles</h3>");

t("generated page: voice + text ordering UI present", () => {
  for (const needle of ["mt-mic", "mt-text", "mt-table", "SpeechRecognition",
                        'rec.lang="zh-HK"', "speechSynthesis", "merchantMenu(DATA.cats)",
                        "parseOrder(text,ITEMS)", "canConfirm(lines)", "readback(lines)",
                        "submitToInbox(lines,localStorage", "loadInbox(localStorage)"])
    assert.ok(page.includes(needle), "missing " + needle);
});

t("generated page: honest local-demo / not-hosted labelling", () => {
  assert.ok(page.includes("餐廳未填 WhatsApp 收單號碼"));
  assert.ok(page.includes("唔會送去餐廳／廚房，唔係真落單"));
  assert.ok(page.includes('"whatsapp":""'));
  assert.ok(page.includes("localStorage"));
  assert.ok(page.includes("Local order inbox (demo)"));
  assert.ok(!/落單成功|已送去廚房|order sent to the kitchen/i.test(page),
            "must not claim the order reached the restaurant");
});

t("generated page: merchant cats embedded, photos not duplicated into DATA", () => {
  assert.ok(page.includes("牛腩麵 Beef Brisket Noodles"));
  assert.ok(!page.includes("base64,AAAA"));
});

t("generated page: every script block parses", () => {
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.equal(scripts.length, 2);
  scripts.forEach(s => new vm.Script(s)); // throws on syntax error
});

t("generated page: shop name with markup is escaped / data cannot break out", () => {
  const evil = generatePage({ shop: '</script><b>x</b>', cats: S.cats }, "<h2>x</h2>");
  assert.ok(!evil.includes("<title></script>"));
  assert.ok(!evil.includes('"</script>'));
  const scripts = [...evil.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 2);
});

// --- waiter flow end-to-end on the merchant menu (same calls the page makes) ---
function fakeStorage() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null),
           setItem: (k, v) => m.set(k, String(v)),
           removeItem: k => m.delete(k) };
}

t("merchant menu -> parse -> readback -> confirm -> local inbox", () => {
  const items = merchantMenu(S.cats);
  const lines = parseOrder("一碗牛腩麵少辣、一杯凍檸茶少甜", items);
  assert.ok(canConfirm(lines));
  assert.equal(readback(lines), "覆單：牛腩麵少辣、凍檸茶少甜，合共 HK$90。係咪要呢啲？");
  const storage = fakeStorage();
  const order = submitToInbox(lines, storage,
    { shop: S.shop, table: "12", transcript: "一碗牛腩麵少辣、一杯凍檸茶少甜", channel: "voice" });
  assert.equal(order.status, "local_demo_not_hosted");
  assert.equal(order.total, 90);
  assert.equal(order.table, "12");
  assert.equal(order.lines.length, 2);
  const inbox = loadInbox(storage);
  assert.equal(inbox.length, 1);
  assert.equal(inbox[0].id, order.id);
  assert.ok(storage.getItem(ORDER_INBOX_KEY).includes("牛腩麵"));
});

t("confirm gate: uncertain / not-found orders never reach the inbox", () => {
  const items = merchantMenu(S.cats);
  const storage = fakeStorage();
  assert.throws(() => submitToInbox(parseOrder("雞飯", items), storage, {}),
                /ORDER_NOT_CONFIRMABLE/);
  assert.throws(() => submitToInbox(parseOrder("一碗牛腩麵、壽司", items), storage, {}),
                /ORDER_NOT_CONFIRMABLE/);
  assert.equal(loadInbox(storage).length, 0);
});

t("sold-out line is excluded from readback, total and order (named as excluded)", () => {
  const items = merchantMenu(S.cats);
  const lines = parseOrder("一碗牛腩麵、是日餐湯", items);
  assert.ok(canConfirm(lines));
  assert.equal(readback(lines), "覆單：牛腩麵，合共 HK$58。係咪要呢啲？");
  const order = submitToInbox(lines, fakeStorage(), {});
  assert.equal(order.total, 58);
  assert.equal(order.lines.length, 1);
  assert.deepEqual(order.excluded_soldout, ["是日餐湯"]);
});

t("inbox appends and survives corrupt storage", () => {
  const items = merchantMenu(S.cats);
  const storage = fakeStorage();
  submitToInbox(parseOrder("凍檸茶", items), storage, {});
  submitToInbox(parseOrder("牛腩麵", items), storage, {});
  assert.equal(loadInbox(storage).length, 2);
  storage.setItem(ORDER_INBOX_KEY, "{broken");
  assert.deepEqual(loadInbox(storage), []);
  const order = submitToInbox(parseOrder("凍檸茶", items), storage, {});
  assert.equal(loadInbox(storage)[0].id, order.id);
});

// --- run the generated page's own scripts against a minimal DOM stub ---
t("generated page script: type order -> waiter readback -> confirm -> inbox", () => {
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const elements = {};
  const makeEl = id => ({ id, value: "", innerHTML: "", textContent: "", style: {},
    classList: { add() {}, remove() {} }, focus() {}, scrollIntoView() {},
    addEventListener() {}, querySelectorAll: () => [],
    click() { if (this.onclick) this.onclick(); } });
  const storage = fakeStorage();
  const ctx = { console, confirm: () => true, localStorage: storage, window: {},
    document: { getElementById: id => elements[id] || (elements[id] = makeEl(id)) } };
  vm.createContext(ctx);
  vm.runInContext(scripts.join("\n;\n"), ctx);

  // no SpeechRecognition in stub -> honest text fallback message
  assert.ok(elements["mt-status"].textContent.includes("打字"));

  // uncertain/not-found first: no confirm offered, nothing submitted
  elements["mt-text"].value = "一碗牛腩麵、壽司";
  elements["mt-text-btn"].click();
  assert.ok(elements["mt-result"].innerHTML.includes("未肯定之前唔會入單"));
  assert.equal(loadInbox(storage).length, 0);

  // clean order: readback shown, confirm submits to local inbox only
  elements["mt-text"].value = "一碗牛腩麵少辣、一杯凍檸茶少甜";
  ctx.document.getElementById("mt-table").value = "12";
  elements["mt-text-btn"].click();
  assert.ok(elements["mt-result"].innerHTML.includes(
    "覆單：牛腩麵少辣、凍檸茶少甜，合共 HK$90。係咪要呢啲？"));
  elements["mt-confirm"].click();
  const inbox = loadInbox(storage);
  assert.equal(inbox.length, 1);
  assert.equal(inbox[0].total, 90);
  assert.equal(inbox[0].status, "local_demo_not_hosted");
  assert.ok(elements["mt-done"].innerHTML.includes("唔係真落單"));
  assert.ok(elements["mt-inbox"].innerHTML.includes("共 1 張"));
});


// --- WhatsApp order delivery ---
t("whatsapp number normalization: HK bare 8-digit, +852, Macau +853, 00 prefix", () => {
  assert.equal(normalizeWhatsappNumber("9123 4567"), "85291234567");
  assert.equal(normalizeWhatsappNumber("+852 9123-4567"), "85291234567");
  assert.equal(normalizeWhatsappNumber("+853 6123 4567"), "85361234567");
  assert.equal(normalizeWhatsappNumber("00852 91234567"), "85291234567");
});

t("whatsapp number normalization: empty/invalid -> '' (honest demo fallback)", () => {
  for (const bad of ["", "  ", null, undefined, "123", "abcdefgh", "012345678",
                     "+852 9123 4567 8901 2345"])
    assert.equal(normalizeWhatsappNumber(bad), "", JSON.stringify(bad));
  assert.equal(buildWhatsappOrderUrl({ lines: [] }, ""), "");
  assert.equal(buildWhatsappOrderUrl(null, "+852 9123 4567"), "");
});

t("builder: merchant WhatsApp field + live honest note present", () => {
  for (const needle of ['id="whatsapp"', 'id="wa-note"', "waNote()",
                        "normalizeWhatsappNumber(S.whatsapp)",
                        "未填：客人頁只係本機示範", "客人撳「傳送」餐廳先收到"])
    assert.ok(indexHtml.includes(needle), "missing " + needle);
});

const pageWa = generatePage({ ...S, whatsapp: "+852 9123 4567" },
                            "<h2>海港小館</h2><h3>粉麵 Noodles</h3>");

t("generated page with number: normalized number + WhatsApp banner embedded", () => {
  assert.ok(pageWa.includes('"whatsapp":"85291234567"'));
  assert.ok(pageWa.includes("WhatsApp 落單"));
  assert.ok(pageWa.includes("要喺 WhatsApp 撳「傳送」，餐廳先收到"));
  assert.ok(pageWa.includes("buildWhatsappOrderUrl(order,DATA.whatsapp)"));
  assert.ok(pageWa.includes("mt-wa-send"));
  assert.ok(pageWa.includes("https://wa.me/"));
  assert.ok(!pageWa.includes("示範模式 Demo"), "must not show demo banner on live WhatsApp page");
  assert.ok(!/落單成功|已送去廚房|order sent to the kitchen/i.test(pageWa),
            "must not claim delivery before customer presses Send");
});

t("generated page with invalid number: falls back to demo, number not embedded", () => {
  const bad = generatePage({ ...S, whatsapp: "123" }, "<h2>x</h2>");
  assert.ok(bad.includes('"whatsapp":""'));
  assert.ok(bad.includes("唔會送去餐廳／廚房，唔係真落單"));
});

t("order payload: whatsapp text + wa.me URL carry items/modifiers/qty/total/table/id", () => {
  const items = merchantMenu(S.cats);
  const lines = parseOrder("兩碗牛腩麵少辣、一杯凍檸茶少甜", items);
  const order = buildOrder(lines, { shop: S.shop, whatsapp: "+852 9123 4567",
    table: "12", transcript: "兩碗牛腩麵少辣、一杯凍檸茶少甜", channel: "voice" });
  assert.equal(order.status, "whatsapp_handoff_pending_customer_send");
  assert.deepEqual(order.delivery, { channel: "whatsapp_deep_link", to: "85291234567" });
  assert.equal(order.total, 148);
  const text = whatsappOrderText(order);
  for (const needle of ["MenuTap 訂單", S.shop, "枱 Table: 12",
                        "牛腩麵 Beef Brisket Noodles 少辣 ×2 — HK$116 (HK$58 × 2)",
                        "凍檸茶 Iced Lemon Tea 少甜 ×1 — HK$32",
                        "合共 Total: HK$148", "單號 Order ID: " + order.id,
                        "客人原話", "請餐廳回覆確認"])
    assert.ok(text.includes(needle), "payload missing " + needle);
  const url = buildWhatsappOrderUrl(order, "+852 9123 4567");
  assert.ok(url.startsWith("https://wa.me/85291234567?text="));
  assert.equal(decodeURIComponent(url.split("?text=")[1]), text);
});

t("no number: order status/delivery stay local demo (no fake delivery)", () => {
  const items = merchantMenu(S.cats);
  const order = buildOrder(parseOrder("凍檸茶", items), { shop: S.shop });
  assert.equal(order.status, "local_demo_not_hosted");
  assert.deepEqual(order.delivery, { channel: "local_only" });
});

t("generated page script (WhatsApp): confirm opens wa.me with order, honest pending-send copy", () => {
  const scripts = [...pageWa.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  const elements = {};
  const makeEl = id => ({ id, value: "", innerHTML: "", textContent: "", style: {},
    classList: { add() {}, remove() {} }, focus() {}, scrollIntoView() {},
    addEventListener() {}, querySelectorAll: () => [],
    click() { if (this.onclick) this.onclick(); } });
  const storage = fakeStorage();
  const opened = [];
  const ctx = { console, confirm: () => true, localStorage: storage,
    window: { open: (url, target) => { opened.push([url, target]); return {}; } },
    document: { getElementById: id => elements[id] || (elements[id] = makeEl(id)) } };
  vm.createContext(ctx);
  vm.runInContext(scripts.join("\n;\n"), ctx);

  elements["mt-text"].value = "一碗牛腩麵少辣、一杯凍檸茶少甜";
  ctx.document.getElementById("mt-table").value = "12";
  elements["mt-text-btn"].click();
  assert.ok(elements["mt-result"].innerHTML.includes("用 WhatsApp 傳送訂單"));
  elements["mt-confirm"].click();

  assert.equal(opened.length, 1);
  assert.ok(opened[0][0].startsWith("https://wa.me/85291234567?text="));
  const sentText = decodeURIComponent(opened[0][0].split("?text=")[1]);
  assert.ok(sentText.includes("牛腩麵 Beef Brisket Noodles 少辣 ×1 — HK$58"));
  assert.ok(sentText.includes("凍檸茶 Iced Lemon Tea 少甜 ×1 — HK$32"));
  assert.ok(sentText.includes("合共 Total: HK$90"));
  assert.ok(sentText.includes("枱 Table: 12"));

  const done = elements["mt-done"].innerHTML;
  assert.ok(done.includes('id="mt-wa-send"'));
  assert.ok(done.includes("https://wa.me/85291234567?text="));
  assert.ok(done.includes("未撳傳送之前，餐廳未收到訂單"));
  const inbox = loadInbox(storage);
  assert.equal(inbox.length, 1);
  assert.equal(inbox[0].status, "whatsapp_handoff_pending_customer_send");
});

console.log("\n" + n + " generated-menu tests pass");
