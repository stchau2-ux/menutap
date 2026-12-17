import fs from "fs";
import { PNG } from "pngjs";
import jsQR from "jsqr";
const PORT = process.argv[2] || "9444";
const OUT = "/workspace/new-business-next/menutap/checks/";
const DL = OUT + "downloads/";
const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
const page = list.find(t => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map(); const errors = []; const dialogs = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
  if (d.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(d.params.type)) errors.push(d.params.type + ": " + d.params.args.map(a => a.value ?? a.description).join(" "));
  if (d.method === "Runtime.exceptionThrown") errors.push("exception: " + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
  if (d.method === "Log.entryAdded" && d.params.entry.level === "error") errors.push("log: " + d.params.entry.text);
  if (d.method === "Page.javascriptDialogOpening") { dialogs.push(d.params.message); send("Page.handleJavaScriptDialog", { accept: true }); }
};
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) return "EVAL ERROR " + JSON.stringify(r.result.exceptionDetails); return r.result?.result?.value ?? r.result; };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const shot = async (name, full = true) => { const s = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: full }); fs.writeFileSync(OUT + name, Buffer.from(s.result.data, "base64")); };
const strip = (t) => t && t.charCodeAt(0) === 0xfeff ? t.slice(1) : t;
const decode = (file) => { const png = PNG.sync.read(fs.readFileSync(file)); const r = jsQR(new Uint8ClampedArray(png.data), png.width, png.height); return r ? { text: r.data, w: png.width, h: png.height } : { text: null, w: png.width, h: png.height }; };
const saveDataUrl = (dataUrl, file) => fs.writeFileSync(file, Buffer.from(dataUrl.split(",")[1], "base64"));
const waitDownload = async (before, ms = 4000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const f = fs.readdirSync(DL).filter(x => !x.endsWith(".crdownload") && !before.includes(x)); if (f.length) return f[0]; await sleep(200); } return null; };
const clickDownload = async (sel) => {
  await ev(`window.__dl = null; if (!window.__hooked) { window.__hooked = true; const orig = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__dl = { name: this.download, href: this.href }; return; } return orig.call(this); }; }`);
  await ev(`document.querySelector('${sel}').click()`); await sleep(600);
  const dl = await ev("JSON.stringify(window.__dl)");
  if (!dl || dl === "null") return null;
  const o = JSON.parse(dl);
  let buf;
  if (o.href.startsWith("data:")) buf = Buffer.from(o.href.split(",")[1], "base64");
  else { const b64 = await ev(`fetch(${JSON.stringify(o.href)}).then(r => r.blob()).then(b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }))`); buf = Buffer.from(b64.split(",")[1], "base64"); }
  fs.writeFileSync(DL + o.name, buf);
  return o.name;
};

await send("Page.enable"); await send("Runtime.enable"); await send("Log.enable");
await send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: DL, eventsEnabled: true }).catch(()=>{});
await send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: DL });
await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "http://127.0.0.1:8794/?t=" + Date.now() }); await sleep(1200);
await ev("localStorage.removeItem('menutap.v1')");
await send("Page.reload"); await sleep(1200);

// sample menu
await ev("document.querySelector('#tabShop').click()"); await sleep(500);
console.log("== Sample Harbour Café ==");
console.log("status:", await ev("document.querySelector('#textQrStatus').textContent"));
console.log("reprint note:", JSON.stringify(await ev("document.querySelector('#reprintNote').textContent")));
const expected = await ev("document.querySelector('#textQrText').textContent");
const prevSrc = await ev("document.querySelector('#textQrBox img').src");
saveDataUrl(prevSrc, OUT + "nohost-textqr-preview.png");
await shot("nohost-shop.png");

let f = await clickDownload("#dlTextQr");
console.log("downloaded file:", f);
const d1 = decode(DL + f);
console.log("decoded equals preview text:", strip(d1.text) === expected, "| size", d1.w + "x" + d1.h);
console.log("---- decoded text start ----\n" + d1.text + "\n---- decoded text end ----");
console.log("starts with BOM:", d1.text.charCodeAt(0) === 0xfeff);
console.log("reprint note after download:", await ev("document.querySelector('#reprintNote').textContent"));

// menu picture
f = await clickDownload("#dlMenuPic");
console.log("menu picture file:", f);
if (f) { fs.copyFileSync(DL + f, OUT + "nohost-menu-picture.png"); const p = PNG.sync.read(fs.readFileSync(DL + f)); console.log("menu picture size:", p.width + "x" + p.height); }

// table card: capture popup
await send("Page.addScriptToEvaluateOnNewDocument", { source: "" });
const targetsBefore = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).map(t => t.id);
await ev("window.print = () => {}; true");
// prevent print dialog in popup by overriding after open is hard; use --disable? Instead intercept: popup calls print after 400ms. We'll read its DOM before.
await ev("window.__opened = []; const ow = window.open; window.open = function (...a) { const w = ow.apply(this, a); window.__opened.push(!!w); return w; }; document.querySelector('#printTextCard').scrollIntoView({block:'center'})"); await sleep(200);
{ const pos = JSON.parse(await ev("JSON.stringify((() => { const r = document.querySelector('#printTextCard').getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; })())"));
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: pos[0], y: pos[1], button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: pos[0], y: pos[1], button: "left", clickCount: 1 }); }
await sleep(1500);
console.log("window.open returned window:", await ev("JSON.stringify(window.__opened)"), "toast:", await ev("document.querySelector('#toast').textContent"));
const targets = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter(t => t.type === "page" && !targetsBefore.includes(t.id));
console.log("popup opened:", targets.length);
if (targets.length) {
  const ws2 = new WebSocket(targets[0].webSocketDebuggerUrl);
  await new Promise(r => ws2.onopen = r);
  let id2 = 0; const pend2 = new Map();
  ws2.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend2.has(d.id)) { pend2.get(d.id)(d); pend2.delete(d.id); } };
  const send2 = (method, params = {}) => new Promise(r => { const i = ++id2; pend2.set(i, r); ws2.send(JSON.stringify({ id: i, method, params })); });
  await send2("Emulation.setEmulatedMedia", { media: "print" });
  await send2("Emulation.setDeviceMetricsOverride", { width: 420, height: 600, deviceScaleFactor: 2, mobile: false });
  await sleep(300);
  const info = await send2("Runtime.evaluate", { expression: "JSON.stringify({text: document.body.innerText, img: document.querySelector('img').src})", returnByValue: true });
  const o = JSON.parse(info.result.result.value);
  console.log("card text:", JSON.stringify(o.text));
  saveDataUrl(o.img, OUT + "nohost-textcard-qr.png");
  const dc = decode(OUT + "nohost-textcard-qr.png");
  console.log("card QR decodes to same menu text:", strip(dc.text) === expected);
  fs.writeFileSync(OUT + "nohost-textcard.html", (await send2("Runtime.evaluate", { expression: "document.documentElement.outerHTML", returnByValue: true })).result.result.value);
  const s = await send2("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(OUT + "nohost-textcard.png", Buffer.from(s.result.data, "base64"));
  ws2.close();
  await send("Target.closeTarget", { targetId: targets[0].id });
}

// change menu: mark Flat White sold out -> reprint warning
await ev("document.querySelector('#tabMenu').click()"); await sleep(200);
await ev("document.querySelector('#catSelect').value='c2'; document.querySelector('#catSelect').dispatchEvent(new Event('change'))"); await sleep(200);
await ev("[...document.querySelectorAll('[data-toggle]')].find(b => b.getAttribute('data-toggle')==='i3').click()"); await sleep(200);
await ev("document.querySelector('#tabShop').click()"); await sleep(400);
console.log("reprint note after change:", await ev("document.querySelector('#reprintNote').textContent"));
await shot("nohost-reprint-warning.png");
const expected2 = await ev("document.querySelector('#textQrText').textContent");
f = await clickDownload("#dlTextQr");
const d2 = decode(DL + f);
console.log("after change, decoded has 'Flat White  HK$42  [SOLD OUT 售罄]':", d2.text.includes("Flat White  HK$42  [SOLD OUT 售罄]"), "| matches preview:", strip(d2.text) === expected2);

// add Chinese dish
await ev("document.querySelector('#tabMenu').click()"); await sleep(200);
await ev("document.querySelector('#addItem').click()"); await sleep(200);
await ev(`document.querySelector('#itemName').value='凍檸茶'; document.querySelector('#itemDesc').value='香港茶餐廳經典，少甜 檸茶走甜都得'; document.querySelector('#itemPrice').value='32'; document.querySelector('#itemAllergens').value=''; document.querySelector('#saveItem').click()`); await sleep(300);
await ev("document.querySelector('#tabShop').click()"); await sleep(400);
const expected3 = await ev("document.querySelector('#textQrText').textContent");
f = await clickDownload("#dlTextQr");
const d3 = decode(DL + f);
console.log("with Chinese dish, decoded matches preview:", strip(d3.text) === expected3, "| contains 凍檸茶:", d3.text.includes("凍檸茶"), "| contains 全日早午餐:", d3.text.includes("全日早午餐"));
console.log("---- decoded (Chinese dish) ----\n" + d3.text + "\n----");
fs.writeFileSync(OUT + "nohost-decoded-chinese.txt", d3.text);
f = await clickDownload("#dlMenuPic");
if (f) { fs.copyFileSync(DL + f, OUT + "nohost-menu-picture-chinese.png"); }
await shot("nohost-shop-chinese.png");

// hosted link QR still works
await ev("document.querySelector('#publicUrl').value = 'harbour-cafe.example/menu'");
await ev("document.querySelector('#saveUrl').click()"); await sleep(500);
console.log("hosted status:", await ev("document.querySelector('#qrStatus').textContent"));
const hb = await ev("(() => { const c = document.querySelector('#qrbox canvas'); if (c) return c.toDataURL('image/png'); const i = document.querySelector('#qrbox img'); return i ? i.src : ''; })()");
saveDataUrl(hb, OUT + "nohost-hosted-qr-preview.png");
console.log("hosted preview decodes to:", decode(OUT + "nohost-hosted-qr-preview.png").text);
f = await clickDownload("#dlQr");
console.log("hosted download file:", f, "decodes to:", f && decode(DL + f).text);
await shot("nohost-shop-hosted.png");

console.log("dialogs seen:", JSON.stringify(dialogs));
console.log("console errors/warnings:", errors.length ? JSON.stringify(errors) : "none");
ws.close();
