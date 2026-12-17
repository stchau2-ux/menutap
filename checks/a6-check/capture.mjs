import fs from "fs";
import path from "path";
import { spawn, execSync } from "child_process";
import { PNG } from "pngjs";
import jsQR from "jsqr";

const ROOT = "/workspace/new-business-next/menutap";
const OUT = path.join(ROOT, "checks/a6-check");
const DL = path.join(OUT, "downloads");
fs.mkdirSync(DL, { recursive: true });
const CDP = "9481";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const log = [];
const say = (...a) => { const s = a.join(" "); log.push(s); console.log(s); };
const decode = (file) => { const png = PNG.sync.read(fs.readFileSync(file)); const r = jsQR(new Uint8ClampedArray(png.data), png.width, png.height, { inversionAttempts: "attemptBoth" }); return { text: r ? r.data : null, w: png.width, h: png.height }; };
try { execSync("fuser -k " + CDP + "/tcp", { stdio: "ignore" }); } catch {}
await sleep(300);
const fileUrl = "file://" + path.join(OUT, "unzipped/MenuTap/app/index.html");
say("Date:", new Date().toString());
say("Opened (headless Chrome, file:// URL, no web server):", fileUrl);
const profile = "/tmp/menutap-a6-" + Date.now();
const chrome = spawn("google-chrome", ["--headless=new", "--disable-popup-blocking", "--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage",
  "--remote-debugging-port=" + CDP, "--user-data-dir=" + profile, "--window-size=1440,1000", "about:blank"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { await (await fetch("http://127.0.0.1:" + CDP + "/json/version")).json(); break; } catch { await sleep(200); } }
await fetch("http://127.0.0.1:" + CDP + "/json/new?" + fileUrl, { method: "PUT" }).catch(() => {});
await sleep(1500);
let list = await (await fetch("http://127.0.0.1:" + CDP + "/json")).json();
const page = list.find(t => t.type === "page" && t.url.startsWith("file://"));
function mk(url) {
  const ws = new WebSocket(url);
  let id = 0; const pending = new Map();
  const ready = new Promise(r => ws.onopen = r);
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  return { ws, ready, send };
}
const P = mk(page.webSocketDebuggerUrl); await P.ready;
const ev = async (expr) => { const r = await P.send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) return "EXC " + JSON.stringify(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result?.result?.value; };
const shot = async (f) => { const s = await P.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true }); fs.writeFileSync(path.join(OUT, f), Buffer.from(s.result.data, "base64")); };
const click = async (sel) => {
  const q = JSON.stringify(sel);
  await ev("document.querySelector(" + q + ").scrollIntoView({block:'center'})"); await sleep(150);
  const pos = JSON.parse(await ev("JSON.stringify((() => { const r = document.querySelector(" + q + ").getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; })())"));
  await P.send("Input.dispatchMouseEvent", { type: "mousePressed", x: pos[0], y: pos[1], button: "left", clickCount: 1 });
  await P.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: pos[0], y: pos[1], button: "left", clickCount: 1 });
  await sleep(400);
};
await P.send("Page.enable");
await P.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
await P.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: DL });
say("Page URL:", await ev("location.href"), "| Title:", await ev("document.title"));
await ev("localStorage.clear()"); await P.send("Page.reload"); await sleep(1500);
say("Shop on first open:", await ev("(document.body.innerText.match(/Harbour Café/)||[''])[0]"));
// Same edit as the earlier buyer check so the menu matches the earlier Letter PDF (Eggs Benedict sold out)
await click("#tabMenu"); await sleep(300);
await ev("[...document.querySelectorAll('[data-toggle]')].find(b => b.getAttribute('data-toggle')==='i1').click()"); await sleep(400);
await click("#tabShop"); await sleep(600);
await shot("01-shop-tab.png");
await click("#dlTextQr"); await sleep(1500);
const before = (await (await fetch("http://127.0.0.1:" + CDP + "/json")).json()).map(t => t.id);
await click("#printTextCard"); await sleep(2500);
const popups = (await (await fetch("http://127.0.0.1:" + CDP + "/json")).json()).filter(t => t.type === "page" && !before.includes(t.id));
say("Clicked Shop tab 'Print table card with menu QR' (#printTextCard); card windows opened:", popups.length);
if (popups.length) {
  const C = mk(popups[0].webSocketDebuggerUrl); await C.ready;
  const ev2 = async (e) => (await C.send("Runtime.evaluate", { expression: e, returnByValue: true })).result?.result?.value;
  say("Card window title:", await ev2("document.title"), "| URL:", popups[0].url);
  const html = await ev2("document.documentElement.outerHTML");
  fs.writeFileSync(path.join(OUT, "text-card-generated.html"), "<!DOCTYPE html>" + html);
  const noPrint = ("<!DOCTYPE html>" + html).replace(/<script>window\.onload[\s\S]*?<\/script>/, "<!-- auto print removed in saved copy only -->");
  fs.writeFileSync(path.join(OUT, "text-card-noprint.html"), noPrint);
  const src = await ev2("document.querySelector('img.qr').src");
  fs.writeFileSync(path.join(OUT, "text-card-qr-embedded.png"), Buffer.from(src.split(",")[1], "base64"));
  say("@page rule in generated card:", (html.match(/@page[^}]*}/) || [""])[0]);
  await C.send("Emulation.setDeviceMetricsOverride", { width: 520, height: 720, deviceScaleFactor: 3, mobile: false });
  await C.send("Emulation.setEmulatedMedia", { media: "print" });
  await sleep(300);
  const s = await C.send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(path.join(OUT, "02-text-card-print-media.png"), Buffer.from(s.result.data, "base64"));
  C.ws.close();
}
// Also capture the hosted-link card for comparison
const before2 = (await (await fetch("http://127.0.0.1:" + CDP + "/json")).json()).map(t => t.id);
const hostedBtn = await ev("JSON.stringify([...document.querySelectorAll('button')].map(b=>[b.id,b.textContent.trim()]))");
say("Buttons on Shop tab:", hostedBtn);
P.ws.close();
try { process.kill(-chrome.pid); } catch {}
fs.writeFileSync(path.join(OUT, "log-capture.txt"), log.join("\n") + "\n");
process.exit(0);
