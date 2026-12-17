import fs from "fs"; import { PNG } from "pngjs"; import jsQR from "jsqr";
const dec = f => { const p = PNG.sync.read(fs.readFileSync(f)); const r = jsQR(new Uint8ClampedArray(p.data), p.width, p.height, { inversionAttempts: "attemptBoth" }); return { t: r ? r.data : null, w: p.width, h: p.height }; };
const dl = dec("downloads/harbour-café-menu-text-qr.png"); const emb = dec("text-card-qr-embedded.png");
fs.writeFileSync("decoded-downloaded-text-qr.txt", dl.t || "DECODE FAILED");
fs.writeFileSync("decoded-embedded-card-qr.txt", emb.t || "DECODE FAILED");
console.log("downloaded QR", dl.w + "x" + dl.h, !!dl.t, "| embedded QR", emb.w + "x" + emb.h, !!emb.t, "| equal:", dl.t === emb.t);
for (const f of fs.readdirSync(".").filter(f => f.startsWith("render-") && f.endsWith(".png")).sort()) { const d = dec(f); fs.writeFileSync(f.replace(".png", "-decoded.txt"), d.t || "DECODE FAILED"); console.log(f, d.w + "x" + d.h, "decoded:", !!d.t, "| equals downloaded:", d.t === dl.t); }
console.log("earlier buyer-check decoded equals current downloaded:", fs.readFileSync("../buyer-check/after/decoded-table-card-qr.txt", "utf8") === dl.t);
if (dl.t) console.log("凍檸茶:", dl.t.includes("凍檸茶"), "sold-out marks:", (dl.t.match(/SOLD OUT/g) || []).length);
