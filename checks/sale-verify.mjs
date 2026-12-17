import fs from "fs";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import { spawn } from "child_process";
import path from "path";

const ROOT = "/workspace/new-business-next/menutap";
const OUT = path.join(ROOT, "checks/sale-verify");
const DL = path.join(OUT, "downloads");
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(DL, { recursive: true });
const PORT_HTTP = "8794";
const PORT_CDP = "9455";

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function decodeFile(file) {
  const png = PNG.sync.read(fs.readFileSync(file));
  const r = jsQR(new Uint8ClampedArray(png.data), png.width, png.height, { inversionAttempts: "attemptBoth" });
  return { text: r ? r.data : null, w: png.width, h: png.height };
}
function killPort(port) {
  try {
    const { execSync } = require("child_process");
    execSync(`fuser -k ${port}/tcp 2>/dev/null || true`, { stdio: "ignore" });
  } catch (_) {}
}

killPort(PORT_HTTP);
killPort(PORT_CDP);
await sleep(300);

const http = spawn("python3", ["-m", "http.server", PORT_HTTP], { cwd: path.join(ROOT, "app"), stdio: "ignore", detached: true });
const chrome = spawn("google-chrome", [
  "--headless=new", "--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage",
  "--disable-popup-blocking",
  `--remote-debugging-port=${PORT_CDP}`,
  "--user-data-dir=/tmp/menutap-sale-verify-chrome2",
  "about:blank"
], { stdio: "ignore", detached: true });

let ready = false;
for (let i = 0; i < 50; i++) {
  try { await (await fetch(`http://127.0.0.1:${PORT_CDP}/json/version`)).json(); ready = true; break; } catch (_) {}
  await sleep(200);
}
if (!ready) throw new Error("Chrome CDP not ready");

await fetch(`http://127.0.0.1:${PORT_CDP}/json/new?http://127.0.0.1:${PORT_HTTP}/`, { method: "PUT" }).catch(()=>{});
await sleep(1000);
let list = await (await fetch(`http://127.0.0.1:${PORT_CDP}/json`)).json();
let page = list.find(t => t.type === "page" && (t.url||"").includes(PORT_HTTP)) || list.find(t => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => { ws.onopen = r; });
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error("EVAL " + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
  return r.result?.result?.value;
};

await send("Page.enable"); await send("Runtime.enable");
await send("Page.navigate", { url: `http://127.0.0.1:${PORT_HTTP}/` });
await sleep(1200);
await ev("localStorage.removeItem('menutap.v1')");
await send("Page.reload"); await sleep(1200);

const report = { steps: [], at: new Date().toISOString() };

const phone = await ev("document.querySelector('#phone').innerText");
report.sample = {
  hasChinese: phone.includes("凍檸茶"),
  hasSoldOut: /sold out/i.test(phone),
  soldOutCount: (phone.match(/sold out/gi) || []).length
};
fs.writeFileSync(path.join(OUT, "phone-sample.txt"), phone);

// Owner edits a dish (toggle first item sold-out)
await ev("document.querySelector('#tabMenu').click()"); await sleep(200);
await ev("document.querySelector('[data-toggle]').click()"); await sleep(400);
const phone2 = await ev("document.querySelector('#phone').innerText");
report.afterEdit = { soldOutCount: (phone2.match(/sold out/gi) || []).length };

await ev("document.querySelector('#tabShop').click()"); await sleep(600);
const status = await ev("document.querySelector('#textQrStatus')?.textContent || ''");
const previewText = await ev("document.querySelector('#textQrText')?.textContent || ''");
const btnDisabled = await ev("!!document.querySelector('#dlTextQr')?.disabled");
report.textQrUi = { status, previewBytes: Buffer.byteLength(previewText, "utf8"), downloadDisabled: btnDisabled };
fs.writeFileSync(path.join(OUT, "preview-menu-text.txt"), previewText);

await ev(`window.__dl=null; if(!window.__hooked){window.__hooked=true; const o=HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click=function(){ if(this.download){ window.__dl={name:this.download,href:this.href}; return;} return o.call(this); };}`);

await ev("document.querySelector('#dlTextQr').click()"); await sleep(800);
let dl = JSON.parse(await ev("JSON.stringify(window.__dl)"));
if (!dl?.href) throw new Error("text QR download failed");
const textQrPath = path.join(DL, dl.name);
fs.writeFileSync(textQrPath, Buffer.from(dl.href.split(",")[1], "base64"));
report.downloadedTextQr = { name: dl.name, bytes: fs.statSync(textQrPath).size };

await ev("window.__dl=null");
await ev("document.querySelector('#dlMenuPic').click()"); await sleep(1000);
dl = JSON.parse(await ev("JSON.stringify(window.__dl)"));
if (!dl) throw new Error("menu picture download failed");
let picBuf;
if (dl.href.startsWith("data:")) picBuf = Buffer.from(dl.href.split(",")[1], "base64");
else {
  const b64 = await ev(`fetch(${JSON.stringify(dl.href)}).then(r=>r.blob()).then(b=>new Promise(res=>{const fr=new FileReader(); fr.onload=()=>res(fr.result); fr.readAsDataURL(b);}))`);
  picBuf = Buffer.from(b64.split(",")[1], "base64");
}
const picPath = path.join(DL, dl.name);
fs.writeFileSync(picPath, picBuf);
report.downloadedMenuPic = { name: dl.name, bytes: picBuf.length, isPng: picBuf[0]===0x89 && picBuf[1]===0x50 };

// Table card: intercept document.write payload via patched open
const cardPayload = await ev(`(async function(){
  let written = null;
  const realOpen = window.open;
  window.open = function(){
    const fake = {
      document: {
        write(html){ written = String(html); },
        close(){},
      }
    };
    return fake;
  };
  document.querySelector('#printTextCard').click();
  await new Promise(r => setTimeout(r, 200));
  window.open = realOpen;
  if (!written) return JSON.stringify({ok:false, reason:'no write'});
  const m = written.match(/src=\"(data:image\\/png;base64,[^\"]+)\"/);
  return JSON.stringify({
    ok: true,
    hasScanEn: written.includes('Scan to read our menu'),
    hasScanZh: written.includes('掃碼睇餐牌'),
    hasShop: written.includes('Harbour'),
    img: m ? m[1] : null,
    len: written.length
  });
})()`);
const card = JSON.parse(cardPayload);
report.tableCard = { ok: card.ok, hasScanEn: card.hasScanEn, hasScanZh: card.hasScanZh, hasShop: card.hasShop, hasImg: !!card.img, htmlLen: card.len };
if (!card.img) throw new Error("table card QR data URL missing: " + JSON.stringify(card));
const cardQrPath = path.join(DL, "table-card-qr.png");
fs.writeFileSync(cardQrPath, Buffer.from(card.img.split(",")[1], "base64"));

const d1 = decodeFile(textQrPath);
const d2 = decodeFile(cardQrPath);
fs.writeFileSync(path.join(OUT, "decoded-text-qr.txt"), d1.text || "(null)");
fs.writeFileSync(path.join(OUT, "decoded-card-qr.txt"), d2.text || "(null)");
report.decode = {
  textQrOk: !!d1.text,
  cardQrOk: !!d2.text,
  textBytes: d1.text ? Buffer.byteLength(d1.text, "utf8") : 0,
  cardBytes: d2.text ? Buffer.byteLength(d2.text, "utf8") : 0,
  textQrMatchesCardQr: !!(d1.text && d2.text && d1.text === d2.text),
  textQrMatchesPreview: !!(d1.text && d1.text === previewText),
  textHasChinese: !!(d1.text && d1.text.includes("凍檸茶")),
  textHasSoldOut: !!(d1.text && d1.text.includes("SOLD OUT")),
  note: "jsQR on this computer only — not a real phone camera scan"
};

// Export tab limits + reset button present
await ev("document.querySelector('#tabExport').click()"); await sleep(200);
report.exportTab = {
  hasLimitsCard: await ev("document.body.innerText.includes('What the text QR and menu picture can and cannot do')"),
  hasReset: await ev("!!document.querySelector('#resetSample')"),
  hasBackup: await ev("!!document.querySelector('#exportJson')")
};

// Reset to sample and download clean sample QR for downloads/ sync
await ev("document.querySelector('#resetSample').click()"); await sleep(200);
// confirm dialog auto? need handle
await send("Page.handleJavaScriptDialog", { accept: true }).catch(()=>{});
await sleep(800);
// If dialog already handled by click timing, ensure sample:
const phone3 = await ev("document.querySelector('#phone')?.innerText || ''");
if (!phone3.includes("凍檸茶")) {
  // force via localStorage clear + reload
  await ev("localStorage.removeItem('menutap.v1')");
  await send("Page.reload"); await sleep(1000);
}
await ev("document.querySelector('#tabShop').click()"); await sleep(600);
const samplePreview = await ev("document.querySelector('#textQrText')?.textContent || ''");
fs.writeFileSync(path.join(OUT, "sample-menu-text.txt"), samplePreview);
await ev("window.__dl=null");
await ev("document.querySelector('#dlTextQr').click()"); await sleep(800);
dl = JSON.parse(await ev("JSON.stringify(window.__dl)"));
const sampleQr = path.join(DL, "sample-" + (dl?.name || "menu-text-qr.png"));
if (dl?.href) fs.writeFileSync(sampleQr, Buffer.from(dl.href.split(",")[1], "base64"));
const dSample = dl?.href ? decodeFile(sampleQr) : { text: null };
report.sampleDecode = {
  ok: !!dSample.text,
  matchesPreview: dSample.text === samplePreview,
  hasChinese: !!(dSample.text && dSample.text.includes("凍檸茶")),
  soldMarks: dSample.text ? (dSample.text.match(/SOLD OUT/g) || []).length : 0
};

// copy sample QR into checks/downloads for consistency note
const pubDl = path.join(ROOT, "checks/downloads");
fs.mkdirSync(pubDl, { recursive: true });
if (dl?.href) {
  fs.writeFileSync(path.join(pubDl, "harbour-café-menu-text-qr.png"), Buffer.from(dl.href.split(",")[1], "base64"));
}
await ev("window.__dl=null");
await ev("document.querySelector('#dlMenuPic').click()"); await sleep(1000);
dl = JSON.parse(await ev("JSON.stringify(window.__dl)"));
if (dl) {
  let buf;
  if (dl.href.startsWith("data:")) buf = Buffer.from(dl.href.split(",")[1], "base64");
  else {
    const b64 = await ev(`fetch(${JSON.stringify(dl.href)}).then(r=>r.blob()).then(b=>new Promise(res=>{const fr=new FileReader(); fr.onload=()=>res(fr.result); fr.readAsDataURL(b);}))`);
    buf = Buffer.from(b64.split(",")[1], "base64");
  }
  fs.writeFileSync(path.join(pubDl, "harbour-café-menu.png"), buf);
  // also regenerate table card QR from intercepted print on sample
  const card2 = JSON.parse(await ev(`(async function(){
    let written=null; const realOpen=window.open; window.open=function(){return {document:{write(h){written=String(h);}, close(){}}};};
    document.querySelector('#printTextCard').click(); await new Promise(r=>setTimeout(r,200)); window.open=realOpen;
    const m = written && written.match(/src=\"(data:image\\/png;base64,[^\"]+)\"/);
    return JSON.stringify({img: m?m[1]:null, textOk: !!(written&&written.includes('掃碼睇餐牌'))});
  })()`));
  if (card2.img) {
    fs.writeFileSync(path.join(OUT, "sample-table-card-qr.png"), Buffer.from(card2.img.split(",")[1], "base64"));
    const regen = path.join(ROOT, "checks/regenerated");
    fs.mkdirSync(regen, { recursive: true });
    fs.writeFileSync(path.join(regen, "menu-text-qr.png"), Buffer.from(card2.img.split(",")[1], "base64"));
    fs.writeFileSync(path.join(regen, "textcard-qr.png"), Buffer.from(card2.img.split(",")[1], "base64"));
    fs.writeFileSync(path.join(regen, "app-menu-text.txt"), samplePreview);
    // also save the downloaded text qr as regenerated menu-text from download file if present
    if (fs.existsSync(sampleQr)) fs.copyFileSync(sampleQr, path.join(regen, "menu-text-qr.png"));
  }
  report.regeneratedSynced = true;
}

fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

ws.close();
try { process.kill(-http.pid); } catch (_) { http.kill(); }
try { process.kill(-chrome.pid); } catch (_) { chrome.kill(); }
