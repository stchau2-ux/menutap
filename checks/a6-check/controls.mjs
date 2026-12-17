import fs from "fs";
import path from "path";
import { spawn, execSync } from "child_process";
const OUT = "/workspace/new-business-next/menutap/checks/a6-check";
const CDP = "9482";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const log = []; const say = (...a) => { const s = a.join(" "); log.push(s); console.log(s); };
try { execSync("fuser -k " + CDP + "/tcp", { stdio: "ignore" }); } catch {}
const chrome = spawn("google-chrome", ["--headless=new", "--disable-gpu", "--no-sandbox", "--disable-dev-shm-usage", "--remote-debugging-port=" + CDP, "--user-data-dir=/tmp/menutap-a6-pdf-" + Date.now(), "about:blank"], { stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { await (await fetch("http://127.0.0.1:" + CDP + "/json/version")).json(); break; } catch { await sleep(200); } }
async function pdf(file, params, out) {
  const t = await (await fetch("http://127.0.0.1:" + CDP + "/json/new?file://" + path.join(OUT, file), { method: "PUT" })).json();
  await sleep(1500);
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const pending = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
  const send = (method, p = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params: p })); });
  const res = await Promise.race([send("Page.printToPDF", params), sleep(15000).then(() => ({ timeout: true }))]);
  if (res.result?.data) { fs.writeFileSync(path.join(OUT, out), Buffer.from(res.result.data, "base64")); say(out, "<-", file, JSON.stringify(params), "| OK"); }
  else say(out, "<-", file, JSON.stringify(params), "| FAILED", JSON.stringify(res).slice(0, 300));
  ws.close();
  await fetch("http://127.0.0.1:" + CDP + "/json/close/" + t.id).catch(() => {});
}
say("Date:", new Date().toString(), "| controls, copies only, product untouched");
for (const c of ["control-H-A5.html","control-I-A2.html","control-J-B5.html"]) {
  await pdf(c, { printBackground: true, preferCSSPageSize: true }, c.replace(".html", "-preferCSS.pdf"));
  await pdf(c, { printBackground: true }, c.replace(".html", "-default.pdf"));
}
try { process.kill(-chrome.pid); } catch {}
fs.writeFileSync(path.join(OUT, "log-controls3.txt"), log.join("\n") + "\n");
process.exit(0);
