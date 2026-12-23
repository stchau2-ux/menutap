// MenuTap open connector — canonical order payload + delivery routing (prototype)
// Spec: ../../INTEGRATION_ARCHITECTURE.md  (schema_version 1.0)
(function (root) {
  function uid(p){return p+"_"+Date.now().toString(36)+Math.random().toString(36).slice(2,10);}
  // lines: [{item:{n,p,sku?},qty,modifiers:[],status}] from voice-match.js
  function buildOrder(lines, opts){
    opts=opts||{};
    var ok=lines.filter(function(l){return l.item&&l.status==="matched";});
    if(!ok.length) throw new Error("NO_MATCHED_LINES");
    var outLines=ok.map(function(l,i){
      var unit=Math.round(l.item.p*100);
      return {line_id:"ln_"+(i+1),item_id:l.item.id||null,sku:l.item.sku||null,
        name_snapshot:{"zh-HK":l.item.n},qty:l.qty,unit_price_minor:unit,
        modifiers:(l.modifiers||[]).map(function(m){return {name:m,price_delta_minor:0};}),
        line_total_minor:unit*l.qty,kitchen_status:"pending"};
    });
    var subtotal=outLines.reduce(function(s,l){return s+l.line_total_minor;},0);
    var service=opts.serviceChargeBps?Math.round(subtotal*opts.serviceChargeBps/10000):0;
    return {schema_version:"1.0",order_id:uid("ord"),
      client_order_id:opts.clientOrderId||uid("c"),
      idempotency_key:opts.idempotencyKey||uid("idem"),
      merchant_id:opts.merchantId||"mer_demo",location_id:opts.locationId||"loc_demo",
      session_id:opts.sessionId||null,
      table:opts.table||{table_id:"tbl_demo",label:"示範枱"},
      channel:"voice_qr",fulfilment:opts.fulfilment||"dine_in",
      menu_version:opts.menuVersion||1,status:"submitted",
      kitchen_status:"pending_acceptance",payment_status:"pay_at_counter",
      currency:"HKD",lines:outLines,
      totals:{subtotal_minor:subtotal,service_charge_minor:service,grand_total_minor:subtotal+service},
      voice:{transcript:opts.transcript||"",language:"zh-HK",confirmed_by_guest:true},
      external_refs:{},created_at:new Date().toISOString()};
  }
  // Delivery routing: primary + escalation chain. POS is one adapter among many;
  // no-POS shops still get dashboard/print/WhatsApp — order is never dropped.
  function routeDeliveries(order, config){
    config=config||{};
    var channels=config.channels||["dashboard","print","whatsapp"];
    return channels.map(function(ch,i){
      return {delivery_id:uid("dlv"),order_id:order.order_id,channel:ch,
        role:i===0?"primary":"escalation",status:"queued",
        event_type:"order.submitted",attempts:0,
        note:ch==="pos"?"adapter: map external_ids, dedupe on order_id":
             ch==="print"?"ESC/POS via local bridge (outbound WSS)":
             ch==="whatsapp"?"utility template + dashboard deep link":
             ch==="email"?"backup copy only, never sole kitchen alert":
             "SSE + repeating sound until accepted"};
    });
  }
  function whatsappText(order){
    var items=order.lines.map(function(l){
      var mods=l.modifiers.map(function(m){return m.name;}).join(" ");
      return "• "+l.name_snapshot["zh-HK"]+(mods?" ("+mods+")":"")+(l.qty>1?" ×"+l.qty:"");
    }).join("\n");
    return "🧾 MenuTap 新單 "+order.order_id+"\n枱: "+order.table.label+"\n"+items+
      "\n合共 HK$"+(order.totals.grand_total_minor/100).toFixed(2)+"（櫃檯付款）";
  }
  var api={buildOrder:buildOrder,routeDeliveries:routeDeliveries,whatsappText:whatsappText};
  if(typeof module!=="undefined")module.exports=api; root.MenuTapConnector=api;
})(typeof window!=="undefined"?window:globalThis);
