const {parseOrder,readback,merchantMenu,canConfirm}=require("./voice-match.js");
let pass=0,fail=0;
function check(name,cond,detail){ if(cond){pass++;console.log("PASS",name)} else {fail++;console.log("FAIL",name,JSON.stringify(detail))} }

// 1 exact + modifiers + multi-item (Stone's example)
let r=parseOrder("一碗牛腩麵少辣、一杯凍檸茶少甜");
check("example 2 items",r.length===2,r);
check("beef brisket matched",r[0].status==="matched"&&r[0].item.n==="牛腩麵"&&r[0].modifiers.includes("少辣"),r[0]);
check("iced lemon tea matched",r[1].status==="matched"&&r[1].item.n==="凍檸茶"&&r[1].modifiers.includes("少甜"),r[1]);
check("readback",readback(r)==="覆單：牛腩麵少辣、凍檸茶少甜，合共 HK$90。係咪要呢啲？",readback(r));

// 2 ASR homophone slip
r=parseOrder("牛南面走蔥");
check("homophone 牛南面->牛腩麵",r[0].status==="matched"&&r[0].item.n==="牛腩麵"&&r[0].modifiers.includes("走蔥"),r[0]);

// 3 quantity
r=parseOrder("兩杯凍奶茶少冰");
check("qty 2 + 少冰",r[0].item.n==="凍奶茶"&&r[0].qty===2&&r[0].modifiers.includes("少冰"),r[0]);

// 4 ambiguous -> 2-3 choices, no silent guess
r=parseOrder("雞飯");
check("雞飯 uncertain with choices",r[0].status==="uncertain"&&r[0].choices.length>=2&&r[0].choices.length<=3,r[0]);

// 5 sold out flagged
r=parseOrder("是日餐湯");
check("sold out",r[0].status==="soldout",r[0]);

// 6 not found
r=parseOrder("壽司");
check("not found",r[0].status==="notfound",r[0]);

// 7 filler words
r=parseOrder("唔該我要一個菠蘿油同埋一杯鴛鴦");
check("filler + 同埋 split",r.length===2&&r[0].item.n==="菠蘿油"&&r[1].item.n==="鴛鴦",r);

// 8 near miss still choices/match not wrong item
r=parseOrder("雲吞面");
check("云/面 slip -> 雲吞麵",r[0].item&&r[0].item.n==="雲吞麵",r[0]);

const mm=merchantMenu([{name:"粉麵 Noodles",items:[{n:"牛腩麵 Beef Brisket",p:"58",out:false},{n:"",p:10},{n:"壞價",p:"x"}]}]);
check("merchant menu adapter",mm.length===1&&mm[0].n==="牛腩麵"&&mm[0].p===58,mm);
check("merchant voice match",parseOrder("一碗牛腩麵少辣",mm)[0].status==="matched");
check("confirm gate blocks uncertain",!canConfirm(parseOrder("雞飯"))&&canConfirm(parseOrder("牛腩麵")));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
