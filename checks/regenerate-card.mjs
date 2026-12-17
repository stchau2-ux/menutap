import fs from "fs";
import { PNG } from "pngjs";
import jsQR from "jsqr";
const OUT = "/workspace/new-business-next/menutap/checks/regenerated/";
const list = await (await fetch("http://127.0.0.1:9334/json")).json();
const page = list.find(t => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value ?? r.result; };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const decode = (file) => { const png = PNG.sync.read(fs.readFileSync(file)); const r = jsQR(new Uint8ClampedArray(png.data), png.width, png.height); return r ? r.data : null; };
const saveDataUrl = (u, f) => fs.writeFileSync(f, Buffer.from(u.split(",")[1], "base64"));

await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: "http://127.0.0.1:8794/?r=" + Date.now() }); await sleep(1200);
await ev("localStorage.removeItem('menutap.v1')");
await send("Page.reload"); await sleep(1200);

// Build the same menu as the saved downloaded QR: sample + Flat White sold out + 凍檸茶
await ev("document.querySelector('#tabMenu').click()"); await sleep(200);
await ev("document.querySelector('#catSelect').value='c2'; document.querySelector('#catSelect').dispatchEvent(new Event('change'))"); await sleep(200);
await ev("[...document.querySelectorAll('[data-toggle]')].find(b => b.getAttribute('data-toggle')==='i3').click()"); await sleep(200);
await ev("document.querySelector('#addItem').click()"); await sleep(200);
await ev(`document.querySelector('#itemName').value='凍檸茶'; document.querySelector('#itemDesc').value='香港茶餐廳經典，少甜 檸茶走甜都得'; document.querySelector('#itemPrice').value='32'; document.querySelector('#itemAllergens').value=''; document.querySelector('#saveItem').click()`); await sleep(300);
await ev("document.querySelector('#tabShop').click()"); await sleep(500);
const appText = await ev("document.querySelector('#textQrText').textContent");
fs.writeFileSync(OUT + "app-menu-text.txt", appText);

// Download menu-text QR now
await ev(`window.__dl = null; const orig = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__dl = { name: this.download, href: this.href }; return; } return orig.call(this); };`);
await ev("document.querySelector('#dlTextQr').click()"); await sleep(600);
const dl = JSON.parse(await ev("JSON.stringify(window.__dl)"));
let buf;
if (dl.href.startsWith("data:")) buf = Buffer.from(dl.href.split(",")[1], "base64");
else { const b64 = await ev(`fetch(${JSON.stringify(dl.href)}).then(r => r.blob()).then(b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }))`); buf = Buffer.from(b64.split(",")[1], "base64"); }
fs.writeFileSync(OUT + "menu-text-qr.png", buf);

// Print table card now, same menu
const before = (await (await fetch("http://127.0.0.1:9334/json")).json()).map(t => t.id);
await ev("document.querySelector('#printTextCard').scrollIntoView({block:'center'})"); await sleep(300);
{ const pos = JSON.parse(await ev("JSON.stringify((() => { const r = document.querySelector('#printTextCard').getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; })())"));
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: pos[0], y: pos[1], button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: pos[0], y: pos[1], button: "left", clickCount: 1 }); }
await sleep(1800);
console.log("toast:", await ev("document.querySelector('#toast').textContent"));
const targets = (await (await fetch("http://127.0.0.1:9334/json")).json()).filter(t => t.type === "page" && !before.includes(t.id));
console.log("card popup opened:", targets.length);
const ws2 = new WebSocket(targets[0].webSocketDebuggerUrl);
await new Promise(r => ws2.onopen = r);
let id2 = 0; const pend2 = new Map();
ws2.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend2.has(d.id)) { pend2.get(d.id)(d); pend2.delete(d.id); } };
const send2 = (method, params = {}) => new Promise(r => { const i = ++id2; pend2.set(i, r); ws2.send(JSON.stringify({ id: i, method, params })); });
await send2("Emulation.setEmulatedMedia", { media: "print" });
await send2("Emulation.setDeviceMetricsOverride", { width: 420, height: 600, deviceScaleFactor: 2, mobile: false });
await sleep(300);
const info = await send2("Runtime.evaluate", { expression: "document.querySelector('img').src", returnByValue: true });
saveDataUrl(info.result.result.value, OUT + "textcard-qr.png");
fs.writeFileSync(OUT + "textcard.html", (await send2("Runtime.evaluate", { expression: "document.documentElement.outerHTML", returnByValue: true })).result.result.value);
const s = await send2("Page.captureScreenshot", { format: "png" });
fs.writeFileSync(OUT + "textcard.png", Buffer.from(s.result.data, "base64"));

const a = decode(OUT + "menu-text-qr.png");
const b = decode(OUT + "textcard-qr.png");
const c = decode(OUT + "textcard.png");
const saved = decode("/workspace/new-business-next/menutap/checks/downloads/harbour-café-menu-text-qr.png");
console.log("new download == new card QR image:", a === b);
console.log("new download == new card screenshot:", a === c);
console.log("new download == saved downloaded QR:", a === saved);
console.log("new card has Flat White sold out:", b.includes("Flat White  HK$42  [SOLD OUT 售罄]"), "| has 凍檸茶:", b.includes("凍檸茶"));
console.log("---- new card QR decoded ----\n" + b + "\n----");
ws.close();
