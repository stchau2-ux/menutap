import fs from "fs";
import { PNG } from "pngjs";
import jsQR from "jsqr";
const PORT = process.argv[2] || "9444";
const OUT = "/workspace/new-business-next/menutap/checks/";
const list = await (await fetch("http://127.0.0.1:" + PORT + "/json")).json();
const page = list.find(t => t.type === "page" && t.url.startsWith("http://127.0.0.1:8794"));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map(); const errors = []; const dialogs = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
  if (d.method === "Runtime.exceptionThrown") errors.push("exception: " + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
  if (d.method === "Log.entryAdded" && d.params.entry.level === "error") errors.push("log: " + d.params.entry.text);
  if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") errors.push("console.error");
  if (d.method === "Page.javascriptDialogOpening") { dialogs.push(d.params.type + ": " + d.params.message); send("Page.handleJavaScriptDialog", { accept: dialogs.length !== 99 && acceptNext }); }
};
let acceptNext = true;
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) return "EVAL ERROR " + JSON.stringify(r.result.exceptionDetails.exception?.description); return r.result?.result?.value ?? r.result; };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const shot = async (name) => { const s = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true }); fs.writeFileSync(OUT + name, Buffer.from(s.result.data, "base64")); };
const decode = (dataUrl) => { const png = PNG.sync.read(Buffer.from(dataUrl.split(",")[1], "base64")); const r = jsQR(new Uint8ClampedArray(png.data), png.width, png.height); return r ? r.data : null; };
await send("Page.enable"); await send("Runtime.enable"); await send("Log.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

async function loadMenu(menu) {
  await send("Page.navigate", { url: "http://127.0.0.1:8794/?t=" + Date.now() }); await sleep(900);
  await ev("localStorage.setItem('menutap.v1', " + JSON.stringify(JSON.stringify(menu)) + ")");
  await send("Page.reload"); await sleep(900);
  await ev("document.querySelector('#tabShop').click()"); await sleep(500);
}
function menu(nItems, descLen, zh) {
  const items = [];
  for (let i = 1; i <= nItems; i++) items.push({ id: "x" + i, name: (zh ? "菜式" : "Dish ") + i, desc: (zh ? "新鮮材料每日準備" : "Fresh ingredients prepared daily ").repeat(Math.ceil(descLen / 12)).slice(0, descLen), price: String(30 + i), allergens: "gluten", soldOut: i % 5 === 0, spicy: false });
  return { shopName: "Long Menu Café", tagline: "Test", currency: "HK$", theme: "teal", categories: [{ id: "c1", name: "Mains", items }] };
}
async function report(label) {
  const st = await ev("document.querySelector('#textQrStatus').textContent");
  const cls = await ev("document.querySelector('#textQrStatus').className");
  const img = await ev("document.querySelector('#textQrBox img') ? document.querySelector('#textQrBox img').src : ''");
  const dis = await ev("document.querySelector('#dlTextQr').disabled");
  console.log("[" + label + "] status class:", cls);
  console.log("[" + label + "] status:", st);
  console.log("[" + label + "] QR shown:", !!img, "| download disabled:", dis);
  if (img) {
    fs.writeFileSync(OUT + "dbg-" + label.replace(/\W+/g, "_") + ".png", Buffer.from(img.split(",")[1], "base64"));
    const dec = decode(img);
    const shown = await ev("document.querySelector('#textQrText').textContent");
    console.log("[" + label + "] decoded matches shown text:", dec === shown, "| decoded bytes:", dec ? new TextEncoder().encode(dec).length : null, "| has descriptions:", dec ? dec.includes("Fresh ingredients") || dec.includes("新鮮材料") : null, "| has allergens:", dec ? dec.includes("Allergens") : null);
  }
  return img;
}

// Case A: full too long, shorter fits (English descriptions)
await loadMenu(menu(40, 60, false));
await report("A auto");
await shot("nohost-long-auto-shorter.png");
await ev("document.querySelector('#textQrMode').value='full'; document.querySelector('#textQrMode').dispatchEvent(new Event('change'))"); await sleep(400);
await report("A choose full");
await shot("nohost-long-full-too-long.png");

// Case B: Chinese menu, even shortest too long
await loadMenu(menu(160, 20, true));
await report("B auto");
await shot("nohost-too-long-chinese.png");
await ev("document.querySelector('#textQrMode').value='names'; document.querySelector('#textQrMode').dispatchEvent(new Event('change'))"); await sleep(300);
await report("B choose shortest");

// Case C: boundary near limit: find size where full fits just under
await loadMenu(menu(60, 25, false));
await report("C 60 dishes");

// Usability: dish delete asks confirmation; cancel keeps dish
await loadMenu(menu(3, 10, false));
await ev("document.querySelector('#tabMenu').click()"); await sleep(300);
acceptNext = false;
await ev("document.querySelector('[data-del]').click()"); await sleep(300);
console.log("[delete] dishes after cancel:", await ev("document.querySelectorAll('[data-del]').length"));
acceptNext = true;
await ev("document.querySelector('[data-del]').click()"); await sleep(300);
console.log("[delete] dishes after confirm:", await ev("document.querySelectorAll('[data-del]').length"));

// Usability: import invalid file message; import cancel keeps menu
console.log("dialogs:", JSON.stringify(dialogs));

// Export tab text
await ev("document.querySelector('#tabExport').click()"); await sleep(300);
await shot("nohost-export.png");
console.log("export mentions no website:", await ev("document.body.innerText.includes('No website needed')"));

// mobile-ish width layout
await send("Emulation.setDeviceMetricsOverride", { width: 420, height: 900, deviceScaleFactor: 1, mobile: true });
await ev("document.querySelector('#tabShop').click()"); await sleep(400);
await shot("nohost-shop-narrow.png");

console.log("errors:", errors.length ? JSON.stringify(errors) : "none");
ws.close();
