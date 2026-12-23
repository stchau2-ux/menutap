const assert=require("assert");
const {parseOrder,MENU}=require("./voice-match.js");
const C=require("./connector.js");
let n=0;const t=(name,fn)=>{fn();n++;console.log("ok",name);};

t("canonical order from voice lines",()=>{
  const lines=parseOrder("一碗牛腩麵少辣、一杯凍檸茶少甜",MENU);
  const o=C.buildOrder(lines,{transcript:"一碗牛腩麵少辣、一杯凍檸茶少甜",table:{table_id:"tbl_12",label:"12"}});
  assert.equal(o.schema_version,"1.0");assert.equal(o.channel,"voice_qr");
  assert.equal(o.payment_status,"pay_at_counter");assert.equal(o.currency,"HKD");
  assert.equal(o.lines.length,2);assert.ok(o.idempotency_key);
  assert.equal(o.totals.grand_total_minor,o.lines.reduce((s,l)=>s+l.line_total_minor,0));
  assert.ok(o.lines[0].modifiers.some(m=>m.name.includes("少辣")));
});
t("service charge bps",()=>{
  const o=C.buildOrder(parseOrder("一碗牛腩麵",MENU),{serviceChargeBps:1000});
  assert.equal(o.totals.service_charge_minor,Math.round(o.totals.subtotal_minor*0.1));
});
t("no matched lines throws, never fake order",()=>{
  assert.throws(()=>C.buildOrder(parseOrder("我要壽司",MENU),{}),/NO_MATCHED/);
});
t("routing: dashboard primary, print/whatsapp escalation, POS optional",()=>{
  const o=C.buildOrder(parseOrder("一杯凍檸茶",MENU),{});
  const d=C.routeDeliveries(o,{});
  assert.deepEqual(d.map(x=>x.channel),["dashboard","print","whatsapp"]);
  assert.equal(d[0].role,"primary");
  const d2=C.routeDeliveries(o,{channels:["pos","dashboard","print"]});
  assert.equal(d2[0].channel,"pos");assert.ok(d2.every(x=>x.order_id===o.order_id));
});
t("whatsapp fallback text",()=>{
  const o=C.buildOrder(parseOrder("兩杯凍檸茶少甜",MENU),{});
  const s=C.whatsappText(o);assert.ok(s.includes("凍檸茶"));assert.ok(s.includes("HK$"));
});
console.log(n+" connector tests pass");
