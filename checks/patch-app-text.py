p='app/app.js'
s=open(p,encoding='utf-8').read()
a='<h2>How to start / 開始</h2>'
assert s.count(a)==1
s=s.replace(a, a + '\n          <p class="notice warn"><strong>The QR code shows the menu as text.</strong> Customers scan it and read the menu as plain text on their phone; it does not open a website. <strong>Print the table card again after every menu change</strong>, or customers will see the old menu.<br/>二維碼顯示嘅係文字餐牌；每次改完餐牌，都要重新列印枱卡。</p>')
b='<p class="hint">Customers point their phone camera at it and the menu appears as plain text. No website needed.</p>'
assert s.count(b)==1
s=s.replace(b, '<p class="hint"><strong>The QR code shows the menu as text.</strong> Customers point their phone camera at it and the menu appears as plain text on their phone. No website needed. 二維碼顯示嘅係文字餐牌。</p>')
c='<strong>Reprint after every change.</strong>'
assert s.count(c)==1
s=s.replace(c, '<strong>Print the table card again after every menu change.</strong>')
open(p,'w',encoding='utf-8').write(s)
print('patched')