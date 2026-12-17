import fs from "fs";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import { spawn, execSync } from "child_process";
import path from "path";

const ROOT = "/workspace/new-business-next/menutap";
const OUT = path.join(ROOT, "checks/sale-verify");
const DL = path.join(OUT, "downloads");
fs.mkdirSync(DL, { recursive: true });
const PORT_HTTP = "8796";
const PORT_CDP = "9456";

function sleep(ms){return new Promise(r=>setTimeout(r,ms));}
function decodeFile(file){
  const png = PNG.sync.read(fs.readFileSync(file));
  const r = jsQR(new Uint8ClampedArray(png.data), png.width, png.height, { inversionAttempts: "attemptBoth" });
  return { text: r ? r.data : null, w: png.width, h: png.height };
}
try { execSync("fuser -k "+PORT_HTTP+"/tcp "+PORT_CDP+"/tcp", {stdio:"ignore"}); } catch {}
await sleep(400);

const http = spawn("python3", ["-m","http.server",PORT_HTTP], { cwd: path.join(ROOT,"app"), stdio:"ignore", detached:true });
const chrome = spawn("google-chrome", [
  "--headless=new","--disable-gpu","--no-sandbox","--disable-dev-shm-usage","--disable-popup-blocking",
  "--remote-debugging-port="+PORT_CDP,
  "--user-data-dir=/tmp/menutap-sale-verify-chrome3","about:blank"
], { stdio:"ignore", detached:true });

for (let i=0;i<50;i++){ try{ await (await fetch("http://127.0.0.1:"+PORT_CDP+"/json/version")).json(); break;}catch{await sleep(200);} }

await fetch("http://127.0.0.1:"+PORT_CDP+"/json/new?http://127.0.0.1:"+PORT_HTTP+"/", { method:"PUT" }).catch(()=>{});
await sleep(1000);
const list = await (await fetch("http://127.0.0.1:"+PORT_CDP+"/json")).json();
const page = list.find(t => t.type==="page" && (t.url||"").includes(PORT_HTTP)) || list.find(t=>t.type==="page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r=>{ws.onopen=r;});
let id=0; const pending=new Map();
ws.onmessage = m => { const d=JSON.parse(m.data); if(d.id&&pending.has(d.id)){pending.get(d.id)(d); pending.delete(d.id);} };
const send=(method,params={})=>new Promise(r=>{const i=++id; pending.set(i,r); ws.send(JSON.stringify({id:i,method,params}));});
const ev=async(expr)=>{ const r=await send("Runtime.evaluate",{expression:expr,awaitPromise:true,returnByValue:true}); if(r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails)); return r.result?.result?.value; };

await send("Page.enable"); await send("Runtime.enable");
await send("Page.navigate",{url:"http://127.0.0.1:"+PORT_HTTP+"/"}); await sleep(1000);
await ev("localStorage.removeItem('menutap.v1')");
await send("Page.reload"); await sleep(1200);

const phone = await ev("document.querySelector('#phone').innerText");
await ev("document.querySelector('#tabShop').click()"); await sleep(700);
const preview = await ev("document.querySelector('#textQrText')?.textContent || ''");
const status = await ev("document.querySelector('#textQrStatus')?.textContent || ''");
fs.writeFileSync(path.join(OUT,"sample-menu-text.txt"), preview);

await ev("window.__dl=null; if(!window.__hooked){window.__hooked=true; const o=HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click=function(){ if(this.download){window.__dl={name:this.download,href:this.href}; return;} return o.call(this);} }");
await ev("document.querySelector('#dlTextQr').click()"); await sleep(800);
let dl = JSON.parse(await ev("JSON.stringify(window.__dl)"));
const textQrPath = path.join(DL, "sample-menu-text-qr.png");
fs.writeFileSync(textQrPath, Buffer.from(dl.href.split(",")[1], "base64"));

await ev("window.__dl=null");
await ev("document.querySelector('#dlMenuPic').click()"); await sleep(1000);
dl = JSON.parse(await ev("JSON.stringify(window.__dl)"));
let picBuf = dl.href.startsWith("data:") ? Buffer.from(dl.href.split(",")[1],"base64")
  : Buffer.from((await ev("fetch("+JSON.stringify(dl.href)+").then(r=>r.blob()).then(b=>new Promise(res=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.readAsDataURL(b);}))")).split(",")[1],"base64");
const picPath = path.join(DL, "sample-menu.png");
fs.writeFileSync(picPath, picBuf);

const card = JSON.parse(await ev("(async function(){ let written=null; const realOpen=window.open; window.open=function(){return {document:{write(h){written=String(h);}, close(){}}};}; document.querySelector('#printTextCard').click(); await new Promise(r=>setTimeout(r,250)); window.open=realOpen; const m=written&&written.match(/src=\"(data:image\\/png;base64,[^\"]+)\"/); return JSON.stringify({ok:!!written, hasZh:!!(written&&written.includes('掃碼睇餐牌')), hasEn:!!(written&&written.includes('Scan to read our menu')), img:m?m[1]:null}); })()"));
const cardPath = path.join(DL, "sample-table-card-qr.png");
if (!card.img) throw new Error("no card img "+JSON.stringify(card));
fs.writeFileSync(cardPath, Buffer.from(card.img.split(",")[1], "base64"));

const d1 = decodeFile(textQrPath);
const d2 = decodeFile(cardPath);
fs.writeFileSync(path.join(OUT,"decoded-sample-text-qr.txt"), d1.text||"(null)");
fs.writeFileSync(path.join(OUT,"decoded-sample-card-qr.txt"), d2.text||"(null)");

// Also keep the earlier edited-menu decode evidence; write combined report
const editedText = fs.existsSync(path.join(OUT,"decoded-text-qr.txt")) ? fs.readFileSync(path.join(OUT,"decoded-text-qr.txt"),"utf8") : null;
const editedCard = fs.existsSync(path.join(OUT,"decoded-card-qr.txt")) ? fs.readFileSync(path.join(OUT,"decoded-card-qr.txt"),"utf8") : null;

await ev("document.querySelector('#tabExport').click()"); await sleep(200);
const exportOk = {
  limits: await ev("document.body.innerText.includes('What the text QR and menu picture can and cannot do')"),
  reset: await ev("!!document.querySelector('#resetSample')"),
  backup: await ev("!!document.querySelector('#exportJson')"),
  import: await ev("!!document.querySelector('#importJson')")
};

const report = {
  verifiedAtHKT: "see box clock",
  method: "headless Chrome CDP + jsQR (computer decode, not phone scan)",
  sample: {
    phoneHasChinese: phone.includes("凍檸茶"),
    phoneSoldOutCount: (phone.match(/sold out/gi)||[]).length,
    textQrStatus: status,
    previewBytes: Buffer.byteLength(preview,"utf8")
  },
  ownerFlow: {
    editedMenuDecodeMatch: !!(editedText && editedCard && editedText === editedCard),
    editedHadEggsSoldOut: !!(editedText && editedText.includes("Eggs Benedict") && editedText.includes("SOLD OUT")),
    sampleTextQrDecodeOk: !!d1.text,
    sampleCardQrDecodeOk: !!d2.text,
    sampleTextMatchesCard: !!(d1.text && d2.text && d1.text === d2.text),
    sampleTextMatchesPreview: d1.text === preview,
    sampleHasChinese: !!(d1.text && d1.text.includes("凍檸茶")),
    sampleSoldOutMarks: d1.text ? (d1.text.match(/SOLD OUT/g)||[]).length : 0,
    tableCardBilingual: card.hasEn && card.hasZh,
    menuPicturePngBytes: picBuf.length,
    menuPictureIsPng: picBuf[0]===0x89 && picBuf[1]===0x50
  },
  exportTab: exportOk
};
fs.writeFileSync(path.join(OUT,"report.json"), JSON.stringify(report,null,2));

// Sync public downloads + regenerated to SAMPLE current menu
const pub = path.join(ROOT,"checks/downloads");
fs.copyFileSync(textQrPath, path.join(pub,"harbour-café-menu-text-qr.png"));
fs.copyFileSync(picPath, path.join(pub,"harbour-café-menu.png"));
const regen = path.join(ROOT,"checks/regenerated");
fs.writeFileSync(path.join(regen,"app-menu-text.txt"), preview);
fs.copyFileSync(textQrPath, path.join(regen,"menu-text-qr.png"));
fs.copyFileSync(cardPath, path.join(regen,"textcard-qr.png"));

console.log(JSON.stringify(report,null,2));
ws.close();
try{process.kill(-http.pid);}catch{http.kill();}
try{process.kill(-chrome.pid);}catch{chrome.kill();}
