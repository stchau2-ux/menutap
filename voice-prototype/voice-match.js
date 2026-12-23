// MenuTap voice-order matching logic — pure JS, testable in Node and browser.
// Cantonese order text -> matched menu items + modifiers + quantity.
// Uncertain matches return 2-3 choices; never silently guess.
"use strict";

const MENU = [
  {id:"beef-brisket-noodle", n:"牛腩麵", en:"Beef Brisket Noodles", p:58, cat:"粉麵", aliases:["牛腩面","牛南面","牛腩","腩麵"], spicy:false, out:false},
  {id:"beef-tendon-noodle", n:"牛筋麵", en:"Beef Tendon Noodles", p:58, cat:"粉麵", aliases:["牛筋面","牛根面"], spicy:false, out:false},
  {id:"wonton-noodle", n:"雲吞麵", en:"Wonton Noodles", p:48, cat:"粉麵", aliases:["云吞面","雲吞面","餛飩麵"], spicy:false, out:false},
  {id:"fishball-noodle", n:"魚蛋粉", en:"Fish Ball Rice Noodles", p:42, cat:"粉麵", aliases:["魚蛋麵","魚蛋粉麵"], spicy:false, out:false},
  {id:"beef-hofun", n:"乾炒牛河", en:"Stir-fried Beef Ho Fun", p:68, cat:"炒粉麵", aliases:["炒牛河","乾炒牛河粉"], spicy:false, out:false},
  {id:"singapore-noodle", n:"星洲炒米", en:"Singapore Fried Vermicelli", p:65, cat:"炒粉麵", aliases:["星州炒米","星洲炒米粉"], spicy:true, out:false},
  {id:"char-siu-rice", n:"叉燒飯", en:"Char Siu Rice", p:55, cat:"飯類", aliases:["叉燒","义燒飯"], spicy:false, out:false},
  {id:"poached-chicken-rice", n:"切雞飯", en:"Poached Chicken Rice", p:56, cat:"飯類", aliases:["白切雞飯","切雞"], spicy:false, out:false},
  {id:"hainan-chicken-rice", n:"海南雞飯", en:"Hainanese Chicken Rice", p:62, cat:"飯類", aliases:["海南雞"], spicy:false, out:false},
  {id:"pineapple-bun", n:"菠蘿油", en:"Pineapple Bun with Butter", p:18, cat:"包點", aliases:["波羅油","菠蘿包"], spicy:false, out:false},
  {id:"egg-tart", n:"蛋撻", en:"Egg Tart", p:12, cat:"包點", aliases:["蛋塔"], spicy:false, out:false},
  {id:"iced-lemon-tea", n:"凍檸茶", en:"Iced Lemon Tea", p:32, cat:"飲品", aliases:["凍寧茶","凍檸檬茶","凍ling茶"], spicy:false, out:false},
  {id:"hot-lemon-tea", n:"熱檸茶", en:"Hot Lemon Tea", p:28, cat:"飲品", aliases:["熱寧茶","熱檸檬茶"], spicy:false, out:false},
  {id:"iced-milk-tea", n:"凍奶茶", en:"Iced Milk Tea", p:32, cat:"飲品", aliases:["凍奶","冰奶茶"], spicy:false, out:false},
  {id:"hot-milk-tea", n:"熱奶茶", en:"Hot Milk Tea", p:28, cat:"飲品", aliases:["熱奶"], spicy:false, out:false},
  {id:"coffee", n:"咖啡", en:"Coffee", p:30, cat:"飲品", aliases:["齋啡","黑咖啡"], spicy:false, out:false},
  {id:"yuenyeung", n:"鴛鴦", en:"Yuenyeung (Coffee + Tea)", p:32, cat:"飲品", aliases:["鴛鴦茶"], spicy:false, out:false},
  {id:"signature-breakfast", n:"招牌全日早餐", en:"Signature Breakfast", p:98, cat:"早餐", aliases:["全日早餐","招牌早餐"], spicy:false, out:false},
  {id:"avocado-toast", n:"牛油果多士", en:"Avocado Toast", p:78, cat:"早餐", aliases:["牛油果吐司"], spicy:true, out:false},
  {id:"soup-of-day", n:"是日餐湯", en:"Soup of the Day", p:48, cat:"早餐", aliases:["餐湯","例湯"], spicy:false, out:true},
];

const MODIFIERS = ["少辣","走辣","加辣","大辣","中辣","微辣","少甜","走甜","多甜","少冰","走冰","多冰","少油","走蔥","多蔥","走芫荽","加底","少飯","多飯","走肥","瘦啲","多汁","少汁","走醬","加蛋","走蛋","烘底","唔烘"];
const QTY = {"一":1,"二":2,"兩":2,"三":3,"四":4,"五":5,"六":6,"1":1,"2":2,"3":3,"4":4,"5":5,"6":6};
// Common Cantonese ASR homophone / simplified slips -> canonical char
const HOMOPHONE = {"寧":"檸","南":"腩","面":"麵","云":"雲","义":"叉","波":"菠","塔":"撻","州":"洲"};

function normalize(s){
  return String(s||"").toLowerCase()
    .replace(/[\s，。、,.!?！？;；:：「」『』()（）]/g,"")
    .split("").map(c=>HOMOPHONE[c]||c).join("");
}
function bigrams(s){const o=new Set();for(let i=0;i<s.length-1;i++)o.add(s.slice(i,i+2));return o;}
function dice(a,b){
  if(!a||!b)return 0; if(a===b)return 1;
  const A=bigrams(a),B=bigrams(b); if(!A.size||!B.size)return a[0]===b[0]?0.3:0;
  let hit=0; A.forEach(g=>{if(B.has(g))hit++}); return 2*hit/(A.size+B.size);
}
function lev(a,b){
  const m=a.length,n=b.length; if(!m||!n)return Math.max(m,n);
  let prev=Array.from({length:n+1},(_,i)=>i);
  for(let i=1;i<=m;i++){const cur=[i];
    for(let j=1;j<=n;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
    prev=cur;}
  return prev[n];
}
function scoreSegment(seg,item){
  const names=[item.n,...(item.aliases||[])].map(normalize);
  let best=0;
  for(const name of names){
    let s=0;
    if(seg===name)s=1;
    else if(seg.includes(name))s=0.92;                 // "我想食牛腩麵" contains item
    else if(name.includes(seg)&&seg.length>=2)s=0.78; // "雞飯" inside 海南雞飯
    else s=Math.max(dice(seg,name), 1-lev(seg,name)/Math.max(seg.length,name.length));
    // partial: longest common substring ratio helps ASR slips
    best=Math.max(best,s);
  }
  return best;
}
function extractModifiers(seg){
  const mods=[]; let rest=seg;
  for(const m of MODIFIERS){ if(rest.includes(m)){mods.push(m); rest=rest.replace(m,"");} }
  return {mods,rest};
}
function extractQty(seg){
  const m=seg.match(/([一二兩三四五六1-6])\s*(碗|杯|碟|個|份|件|客)/);
  if(m)return {qty:QTY[m[1]]||1, rest:seg.replace(m[0],"")};
  return {qty:1,rest:seg};
}
const FILLER=/唔該|麻煩|我想要|我想食|我想飲|我要|俾我|畀我|幫我|同我|要|食|飲|嚟|來/g;

function parseSegment(raw,menu){
  const norm=normalize(raw);
  const {mods,rest:r1}=extractModifiers(norm);
  const {qty,rest:r2}=extractQty(r1);
  const seg=r2.replace(FILLER,"");
  if(!seg)return null;
  const ranked=(menu||MENU).map(item=>({item,score:scoreSegment(seg,item)}))
    .sort((a,b)=>b.score-a.score);
  const top=ranked[0],second=ranked[1]||{score:0};
  const base={raw:raw.trim(),segment:seg,qty,modifiers:mods};
  if(top.score>=0.62 && top.score-second.score>=0.12)
    return {...base,status:top.item.out?"soldout":"matched",item:top.item,score:+top.score.toFixed(2),choices:[]};
  if(top.score>=0.35)
    return {...base,status:"uncertain",item:null,score:+top.score.toFixed(2),
      choices:ranked.filter(r=>r.score>=0.35).slice(0,3).map(r=>({item:r.item,score:+r.score.toFixed(2)}))};
  return {...base,status:"notfound",item:null,score:+top.score.toFixed(2),choices:[]};
}

function parseOrder(text,menu){
  const parts=String(text||"").split(/[、，,;；]|同埋|仲有|再加|加埋|\s+同\s+/).map(s=>s.trim()).filter(Boolean);
  // also split "X同Y" when both sides non-empty and no other separator worked
  const segs=[];
  for(const p of parts){
    if(p.includes("同")&&p.length>4){p.split("同").forEach(x=>x.trim()&&segs.push(x));}
    else segs.push(p);
  }
  return segs.map(s=>parseSegment(s,menu)).filter(Boolean);
}

function readback(lines){
  // Waiter readback covers matched lines only: sold-out items are never
  // read back as if ordered, and never counted in the total.
  const ok=(lines||[]).filter(l=>l.item&&l.status==="matched");
  if(!ok.length)return "";
  const parts=ok.map(l=>`${l.item.n}${l.modifiers.length?l.modifiers.join(""):""}${l.qty>1?" ×"+l.qty:""}`);
  const total=Math.round(ok.reduce((s,l)=>s+l.item.p*l.qty,0)*100)/100;
  return `覆單：${parts.join("、")}，合共 HK$${total}。係咪要呢啲？`;
}

if(typeof module!=="undefined"&&module.exports)
  module.exports={MENU,MODIFIERS,normalize,scoreSegment,parseSegment,parseOrder,readback};

// Merchant menu (MenuTap builder S.cats) -> voice menu. Strips English suffix
// for matching, keeps display name; invalid price/name rows dropped, never guessed.
function merchantMenu(cats){
  const out=[];
  (cats||[]).forEach((c,ci)=>((c&&c.items)||[]).forEach((i,ii)=>{
    const raw=String((i&&i.n)||"").trim(), p=Number(i&&i.p);
    if(!raw||!isFinite(p)||p<0)return;
    const zh=raw.replace(/[A-Za-z][A-Za-z '\-]*$/,"").trim()||raw;
    out.push({id:`m${ci}-${ii}`,n:zh,display:raw,en:"",p,cat:String(c.name||"").replace(/[A-Za-z][A-Za-z '\-]*$/,"").trim(),
      aliases:zh!==raw?[raw]:[],spicy:!!i.spicy,out:!!i.out});
  }));
  return out;
}
// Confirm gate: order may submit only if every line matched/soldout-resolved
// and at least one matched; uncertain/notfound block submission.
function canConfirm(lines){
  return Array.isArray(lines)&&lines.some(l=>l.status==="matched"&&l.item)
    &&!lines.some(l=>l.status==="uncertain"||l.status==="notfound");
}
// Order record + delivery. With a merchant WhatsApp number the confirmed
// order is handed to WhatsApp as a pre-filled wa.me deep link: the customer
// still has to press Send in WhatsApp, so status stays
// "whatsapp_handoff_pending_customer_send" — never claim the restaurant has
// received it before that. Without a (valid) number the order only goes to
// this device's localStorage inbox (demo) and status says so on every record.
const ORDER_INBOX_KEY="menutap-order-inbox-v1";
function loadInbox(storage){
  try{const v=JSON.parse(storage.getItem(ORDER_INBOX_KEY));return Array.isArray(v)?v:[];}
  catch(e){return[];}
}
// Merchant WhatsApp number -> wa.me digits (country code + number, no "+").
// A bare 8-digit number is treated as Hong Kong (+852); Macau/other merchants
// must include their country code (e.g. +853 ...). Anything implausible
// returns "" so the page falls back to honest demo mode instead of sending
// an order to a wrong/garbage number.
function normalizeWhatsappNumber(raw){
  let d=String(raw||"").replace(/\D/g,"");
  if(d.startsWith("00"))d=d.slice(2);
  if(d.length===8)d="852"+d;
  if(d.length<8||d.length>15||d.startsWith("0"))return "";
  return d;
}
function buildOrder(lines,opts){
  opts=opts||{};
  if(!canConfirm(lines))throw new Error("ORDER_NOT_CONFIRMABLE");
  const ok=lines.filter(l=>l.item&&l.status==="matched");
  const whatsapp=normalizeWhatsappNumber(opts.whatsapp);
  return {
    id:"mt-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8),
    created_at:opts.now||new Date().toISOString(),
    shop:String(opts.shop||""),table:String(opts.table||""),
    transcript:String(opts.transcript||""),channel:String(opts.channel||"voice_or_text"),
    status:whatsapp?"whatsapp_handoff_pending_customer_send":"local_demo_not_hosted",
    delivery:whatsapp?{channel:"whatsapp_deep_link",to:whatsapp}:{channel:"local_only"},
    currency:"HKD",
    lines:ok.map(l=>({item_id:l.item.id||null,name:l.item.display||l.item.n,
      qty:l.qty,modifiers:(l.modifiers||[]).slice(),unit_price:l.item.p,
      line_total:Math.round(l.item.p*l.qty*100)/100})),
    excluded_soldout:lines.filter(l=>l.item&&l.status==="soldout").map(l=>l.item.n),
    total:Math.round(ok.reduce((s,l)=>s+l.item.p*l.qty,0)*100)/100,
  };
}
function submitToInbox(lines,storage,opts){
  if(!storage||typeof storage.getItem!=="function"||typeof storage.setItem!=="function")
    throw new Error("NO_STORAGE");
  const order=buildOrder(lines,opts);
  const inbox=loadInbox(storage);inbox.push(order);
  storage.setItem(ORDER_INBOX_KEY,JSON.stringify(inbox));
  return order;
}
// Human-readable order payload the customer sends to the merchant on WhatsApp.
function whatsappOrderText(order){
  const rows=["🧾 MenuTap 訂單 Order"];
  if(order.shop)rows.push("店舖 Shop: "+order.shop);
  if(order.table)rows.push("枱 Table: "+order.table);
  rows.push("————————");
  (order.lines||[]).forEach(l=>{
    rows.push("• "+l.name+((l.modifiers||[]).length?" "+l.modifiers.join(" "):"")+
      " ×"+l.qty+" — HK$"+l.line_total+
      (l.qty>1?" (HK$"+l.unit_price+" × "+l.qty+")":""));
  });
  rows.push("————————");
  rows.push("合共 Total: HK$"+order.total);
  if((order.excluded_soldout||[]).length)
    rows.push("（售罄未入單 Sold out, not included: "+order.excluded_soldout.join("、")+"）");
  rows.push("單號 Order ID: "+order.id);
  rows.push("時間 Time: "+order.created_at);
  if(order.transcript)rows.push("客人原話: 「"+order.transcript+"」");
  rows.push("請餐廳回覆確認，謝謝。Please reply to confirm. 🙏");
  return rows.join("\n");
}
// wa.me deep link with the order pre-filled; "" when no valid merchant number.
function buildWhatsappOrderUrl(order,rawNumber){
  const num=normalizeWhatsappNumber(rawNumber);
  if(!num||!order)return "";
  return "https://wa.me/"+num+"?text="+encodeURIComponent(whatsappOrderText(order));
}
if(typeof module!=="undefined"&&module.exports)
  Object.assign(module.exports,{merchantMenu,canConfirm,ORDER_INBOX_KEY,loadInbox,
    buildOrder,submitToInbox,normalizeWhatsappNumber,whatsappOrderText,buildWhatsappOrderUrl});
