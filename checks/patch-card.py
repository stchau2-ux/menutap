p='app/app.js'
s=open(p,encoding='utf-8').read()
start=s.index('  function printTextCard() {')
end=s.index('</div><script>window.onload=()=>setTimeout(()=>window.print(),400)</script></body></html>' + chr(96) + ';', start)
old=s[start:end]
assert old.count('70mm')==2, old.count('70mm')
new = r'''  function printTextCard() {
    const q = currentTextQr();
    if (!q) { toast("The menu is too long for one QR code"); return; }
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/>
<title>${esc(state.shopName)} — menu QR table card</title>
<style>
@page { size: A6 portrait; margin: 0; }
html,body{margin:0;padding:0;background:#fff;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:system-ui,"Noto Sans CJK HK","PingFang HK",sans-serif}
.card{width:105mm;height:148mm;margin:8mm auto;background:#fff;color:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:4mm 5mm;box-sizing:border-box;border:1px solid #bbb}
.shop{margin:0;font-size:21pt;font-weight:800;line-height:1.15;color:#000;max-width:95mm;overflow-wrap:anywhere}
.tag{margin:1.5mm 0 0;color:#000;font-size:11pt;font-weight:600}
img.qr{display:block;width:92mm;height:92mm;margin:2.5mm 0 0;image-rendering:pixelated;image-rendering:crisp-edges}
.scan{margin-top:2.5mm;font-size:16pt;font-weight:800;line-height:1.25;color:#000}
.note{margin-top:2mm;font-size:10pt;font-weight:600;color:#000;line-height:1.35}
@media print{body{background:#fff}.card{margin:0;border:0}}
</style></head><body><div class="card">
<div class="shop">${esc(state.shopName)}</div>
${state.tagline ? `<div class="tag">${esc(state.tagline)}</div>` : ""}
<img class="qr" src="${q.png}" alt="QR code containing the menu"/>
<div class="scan">Scan to read our menu<br/>掃碼睇餐牌</div>
<div class="note">Point your phone camera at the QR code.<br/>The menu appears as text on your phone.<br/>用手機相機掃描，餐牌會以文字顯示。</div>
'''
s=s[:start]+new+s[end:]
open(p,'w',encoding='utf-8').write(s)
