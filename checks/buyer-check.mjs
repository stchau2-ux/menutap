import fs from "fs";
import path from "path";
import { spawn, execSync } from "child_process";
import { PNG } from "pngjs";
import jsQR from "jsqr";

const ROOT = "/workspace/new-business-next/menutap";
const LABEL = process.argv[2] || "before";
const FRESH = process.argv[3];
const OUT = path.join(ROOT, "checks/buyer-check", LABEL);
const DL = path.join(OUT, "downloads");
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(DL, { recursive: true });
const CDP = "9477";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const log = [];
const say = (...a) => { const s = a.join(" "); log.push(s); console.log(s); };
const decode = (file) => { const png = PNG.sync.read(fs.readFileSync(file)); const r = jsQR(new Uint8ClampedArray(png.data), png.width, png.height, { inversionAttempts: "attemptBoth" }); return { text: r ? r.data : null, w: png.width, h: png.height }; };
try { execSync("fuser -k " + CDP + "/tcp", { stdio: "ignore" }); } catch {}
await sleep(300);

const indexPath = path.join(FRESH, "MenuTap/app/index.html");
const fileUrl = "file://" + indexPath;
say("Opened (headless Chrome, file:// URL, no web server):", fileUrl);

async function launch(popupFlag, profile) {
  const args = ["--headless=new", "--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage",
    "--remote-debugging-port=" + CDP, "--user-data-dir=" + profile, "--window-size=1440,1000", "about:blank"];
  if (popupFlag) args.splice(1, 0, popupFlag);
  const p = spawn("google-chrome", args, { stdio: "ignore", detached: true });
  for (let i = 0; i < 60; i++) { try { await (await fetch("http://127.0.0.1:" + CDP + "/json/version")).json(); break; } catch { await sleep(200); } }
  return p;
}
async function attach() {
  await fetch("http://127.0.0.1:" + CDP + "/json/new?" + fileUrl, { method: "PUT" }).catch(() => {});
  await sleep(1200);
  const list = await (await fetch("http://127.0.0.1:" + CDP + "/json")).json();
  const page = list.find(t => t.type === "page" && t.url.startsWith("file://"));
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let id = 0; const pending = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) return "EXC " + JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result?.result?.value; };
  const shot = async (f) => { const s = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true }); fs.writeFileSync(path.join(OUT, f), Buffer.from(s.result.data, "base64")); };
  const click = async (sel) => {
    const q = JSON.stringify(sel);
    await ev("document.querySelector(" + q + ").scrollIntoView({block:'center'})"); await sleep(150);
    const pos = JSON.parse(await ev("JSON.stringify((() => { const r = document.querySelector(" + q + ").getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; })())"));
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: pos[0], y: pos[1], button: "left", clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: pos[0], y: pos[1], button: "left", clickCount: 1 });
    await sleep(400);
  };
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: DL });
  return { send, ev, shot, click, ws, url: page.url };
}

let chrome = await launch(null, "/tmp/menutap-buyer-" + LABEL + "-1");
let P = await attach();
say("Page URL after load:", P.url);
say("Title:", await P.ev("document.title"));
await P.ev("localStorage.clear()"); await P.send("Page.reload"); await sleep(1200);
say("Tabs:", await P.ev("[...document.querySelectorAll('[id^=tab]')].map(t=>t.id+':'+t.textContent.trim()).join(' | ')"));
say("Harbour Café on first open:", await P.ev("document.body.innerText.includes('Harbour Café')"));
await P.shot("01-first-open.png");

await P.click("#tabMenu"); await sleep(300);
await P.shot("02-menu-tab.png");
const toggles = await P.ev("JSON.stringify([...document.querySelectorAll('[data-toggle]')].map(b => [b.getAttribute('data-toggle'), b.textContent.trim()]))");
fs.writeFileSync(path.join(OUT, "menu-toggles.json"), toggles || "");
if (process.env.SAMPLE !== '1') { await P.ev("[...document.querySelectorAll('[data-toggle]')].find(b => b.getAttribute('data-toggle')==='i1').click()"); } await sleep(400);
say(process.env.SAMPLE === '1' ? "Sample menu, no edit. i1:" : "Toggled i1:", await P.ev("(() => { const s = JSON.parse(localStorage.getItem('menutap.v1')); const e = s.categories.flatMap(c=>c.items).find(i=>i.id==='i1'); return e.name + ' soldOut=' + e.soldOut; })()"));
await P.shot("03-menu-edited-eggs-soldout.png");
await P.click("#tabExport"); await sleep(400);
say("Export tab text has backup/import/reset:", await P.ev("JSON.stringify(['Export project JSON','Import','Reset to sample menu'].map(t => [t, document.body.innerText.includes(t)]))" ));
await P.shot("09-export-tab.png");

await P.click("#tabShop"); await sleep(600);
say("Text QR status:", await P.ev("document.querySelector('#textQrStatus').textContent.trim()"));
say("Shop-tab reprint notice:", await P.ev("[...document.querySelectorAll('.notice.warn')].map(e=>e.innerText.trim()).join(' || ')"));
say("Shop-tab text-QR intro:", await P.ev("document.querySelector('#textQrMode').previousElementSibling?.innerText"));
await P.shot("04-shop-tab.png");
const previewText = await P.ev("document.querySelector('#textQrText').textContent");
fs.writeFileSync(path.join(OUT, "preview-menu-text.txt"), previewText || "");

await P.click("#dlTextQr"); await sleep(1500);
say("Toast after download:", await P.ev("document.querySelector('#toast').textContent"));
say("Downloads after 'Download menu-text QR':", fs.readdirSync(DL).join(", ") || "(none)");

let before = (await (await fetch("http://127.0.0.1:" + CDP + "/json")).json()).map(t => t.id);
await P.click("#printTextCard"); await sleep(1800);
let popups = (await (await fetch("http://127.0.0.1:" + CDP + "/json")).json()).filter(t => t.type === "page" && !before.includes(t.id));
say("DEFAULT pop-up setting: print window opened =", popups.length, "| toast:", await P.ev("document.querySelector('#toast').textContent"));
await P.shot("05-print-default-popup.png");
P.ws.close();
try { execSync("pkill -f menutap-buyer-" + LABEL + "-1"); } catch {}
await sleep(1500);

chrome = await launch("--disable-popup-blocking", "/tmp/menutap-buyer-" + LABEL + "-2");
P = await attach();
await P.ev("localStorage.clear()"); await P.send("Page.reload"); await sleep(1200);
await P.click("#tabMenu"); await sleep(300);
if (process.env.SAMPLE !== '1') { await P.ev("[...document.querySelectorAll('[data-toggle]')].find(b => b.getAttribute('data-toggle')==='i1').click()"); await sleep(400); }
await P.click("#tabShop"); await sleep(600);
await P.click("#dlTextQr"); await sleep(1500);
before = (await (await fetch("http://127.0.0.1:" + CDP + "/json")).json()).map(t => t.id);
await P.click("#printTextCard"); await sleep(2000);
popups = (await (await fetch("http://127.0.0.1:" + CDP + "/json")).json()).filter(t => t.type === "page" && !before.includes(t.id));
say("POP-UP BLOCKING DISABLED: print window opened =", popups.length, "| toast:", await P.ev("document.querySelector('#toast').textContent"));
say("Reprint note after download+print:", await P.ev("document.querySelector('#reprintNote').textContent.trim()"));
if (popups.length) {
  const ws2 = new WebSocket(popups[0].webSocketDebuggerUrl);
  await new Promise(r => ws2.onopen = r);
  let id2 = 0; const pend2 = new Map();
  ws2.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend2.has(d.id)) { pend2.get(d.id)(d); pend2.delete(d.id); } };
  const send2 = (method, params = {}) => new Promise(r => { const i = ++id2; pend2.set(i, r); ws2.send(JSON.stringify({ id: i, method, params })); });
  const ev2 = async (e) => (await send2("Runtime.evaluate", { expression: e, returnByValue: true })).result?.result?.value;
  await sleep(800);
  say("Card window title:", await ev2("document.title"));
  fs.writeFileSync(path.join(OUT, "table-card.html"), await ev2("document.documentElement.outerHTML"));
  const src = await ev2("document.querySelector('img').src");
  fs.writeFileSync(path.join(OUT, "table-card-qr-embedded.png"), Buffer.from(src.split(",")[1], "base64"));
  await send2("Emulation.setDeviceMetricsOverride", { width: 520, height: 720, deviceScaleFactor: 3, mobile: false });
  await sleep(300);
  let s = await send2("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(OUT, "06-table-card-screen.png"), Buffer.from(s.result.data, "base64"));
  await send2("Emulation.setEmulatedMedia", { media: "print" });
  await sleep(300);
  s = await send2("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(OUT, "07-table-card-print-media.png"), Buffer.from(s.result.data, "base64"));
  const pdf = await Promise.race([send2("Page.printToPDF", { preferCSSPageSize: true, printBackground: true }), new Promise(r => setTimeout(() => r({}), 8000))]);
  if (!pdf.result) say("printToPDF timed out (print dialog likely open)");
  if (pdf.result?.data) fs.writeFileSync(path.join(OUT, "table-card-print.pdf"), Buffer.from(pdf.result.data, "base64"));
  say("Card CSS:", await ev2("JSON.stringify({img: getComputedStyle(document.querySelector('img')).width, card: getComputedStyle(document.querySelector('.card')).width + 'x' + getComputedStyle(document.querySelector('.card')).height, tagline: document.querySelector('p') ? getComputedStyle(document.querySelector('p')).color : null, note: document.querySelector('.note') ? getComputedStyle(document.querySelector('.note')).color : null})"));
  ws2.close();
}
await P.click("#tabMenu"); await sleep(300);
await P.ev("[...document.querySelectorAll('[data-toggle]')].find(b => b.getAttribute('data-toggle')==='i2').click()"); await sleep(400);
await P.click("#tabShop"); await sleep(600);
say("After another edit, reprint note:", await P.ev("document.querySelector('#reprintNote').textContent.trim()"));
await P.shot("08-reprint-warning-after-edit.png");

say("step export"); await Promise.race([P.ev("document.querySelector('#tabExport').click()"), new Promise(r=>setTimeout(()=>r('TIMEOUT'),5000))]); await sleep(400);
await Promise.race([P.shot("09-export-tab.png"), new Promise(r=>setTimeout(()=>r(0),5000))]); say("step export done");

say("step decode"); const dls = fs.readdirSync(DL).filter(f => f.endsWith(".png"));
say("Download folder:", dls.map(f => f + " (" + fs.statSync(path.join(DL, f)).size + " bytes)").join(", "));
const textQr = dls.find(f => f.includes("menu-text-qr"));
const res = {};
if (textQr) { const d = decode(path.join(DL, textQr)); res.textQr = d.text; fs.writeFileSync(path.join(OUT, "decoded-downloaded-text-qr.txt"), d.text || "DECODE FAILED"); say("Downloaded text QR", d.w + "x" + d.h, "decoded:", d.text ? "yes" : "NO"); }
if (fs.existsSync(path.join(OUT, "table-card-qr-embedded.png"))) { const d = decode(path.join(OUT, "table-card-qr-embedded.png")); res.cardQr = d.text; fs.writeFileSync(path.join(OUT, "decoded-table-card-qr.txt"), d.text || "DECODE FAILED"); say("Table-card embedded QR", d.w + "x" + d.h, "decoded:", d.text ? "yes" : "NO"); }
for (const f of ["06-table-card-screen.png", "07-table-card-print-media.png"]) if (fs.existsSync(path.join(OUT, f))) { const d = decode(path.join(OUT, f)); say(f, "decoded:", d.text ? "yes" : "NO", "| equals downloaded:", d.text === res.textQr); }
if (fs.existsSync(path.join(OUT, "table-card-print.pdf"))) { execSync("pdftoppm -r 300 -png " + JSON.stringify(path.join(OUT, "table-card-print.pdf")) + " " + JSON.stringify(path.join(OUT, "pdf-page"))); for (const f of fs.readdirSync(OUT).filter(f => f.startsWith("pdf-page"))) { const d = decode(path.join(OUT, f)); say("PDF render", f, d.w + "x" + d.h, "decoded:", d.text ? "yes" : "NO", "| equals downloaded:", d.text === res.textQr); } }
say("Downloaded text QR == table-card QR:", res.textQr === res.cardQr);
say("Downloaded text QR == on-screen preview text:", res.textQr === previewText);
if (res.cardQr) { say("Card has 凍檸茶:", res.cardQr.includes("凍檸茶"), "| sold-out marks:", (res.cardQr.match(/SOLD OUT/g) || []).length, "| Eggs Benedict sold out:", /Eggs Benedict[^\n]*SOLD OUT/.test(res.cardQr)); }
P.ws.close();
try { process.kill(-chrome.pid); } catch {}
fs.writeFileSync(path.join(OUT, "log.txt"), log.join("\n") + "\n");
process.exit(0);
