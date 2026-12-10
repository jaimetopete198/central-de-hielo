'use strict';
/* ===== Vista del cliente: mis pedidos y automático ===== */
function histItem(o,up){
  const s=statusOf(o);
  const meta=(o.source==='auto'?'<span class="badge">Auto</span>':'')+esc(up?deliveryText(o):fmtTime(o.ts))+(o.note?' · '+esc(o.note):'');
  const act=up?'<button class="mini-link'+(cs.armed===o.id?' armed':'')+'" data-cancel="'+esc(o.id)+'">'+(cs.armed===o.id?'¿Seguro? Toca otra vez':'Cancelar')+'</button>'
    :'<button class="mini-link" data-rep="'+esc(o.id)+'">Pedir igual</button>';
  return '<div class="my-order"><div><div class="mo-items">'+esc(bagsText(need(o)))+'</div><div class="mo-meta">'+meta+'</div></div>'+
    '<div class="mo-right"><div class="mo-total">'+money(o.total)+'</div><div class="mo-act">'+act+'<span class="pill static '+s+'">'+STATUS_TXT[s]+'</span></div></div></div>';
}

function renderHist(el,c){
  const t=todayISO(),all=clientOrders(c.code),m0=new Date();m0.setDate(1);m0.setHours(0,0,0,0);
  const up=all.filter(o=>isFuture(o)&&o.status!=='entregado').reverse();
  const past=all.filter(o=>orderDay(o)<=t);
  const st=statsOf(past.filter(o=>(o.deliverAt||o.ts)>=m0.getTime()));
  let lastD='';
  const list=past.slice(0,30).map(o=>{const d=orderDay(o),h=d!==lastD?'<div class="grp">'+esc(dayLabel(d))+'</div>':'';lastD=d;return h+histItem(o,false);}).join('');
  el.innerHTML='<div class="cw">'+clientHeader(c)+
    (cs.flash?'<div class="flash" role="status">'+esc(cs.flash)+'</div>':'')+
    '<div class="sub-title">Este mes</div>'+
    '<div class="hstats three"><div class="hst"><span>Pedidos</span><b>'+st.n+'</b></div><div class="hst"><span>Bolsas</span><b>'+st.bags+'</b></div><div class="hst"><span>Gastado</span><b>'+money(st.rev)+'</b></div></div>'+
    (up.length?'<div class="up-box"><div class="up-h">Próximos</div>'+up.map(o=>histItem(o,true)).join('')+'</div>':'')+
    (list||'<div class="empty">Todavía no tienes pedidos.</div>')+'</div>';
  bindHeader(el);
  el.querySelectorAll('[data-rep]').forEach(b=>b.onclick=()=>{
    const o=state.orders.find(x=>x.id===b.dataset.rep);if(!o)return;
    cs.draft=newDraft();SIZES.forEach(s=>cs.draft[s].necesita=o.items[s].necesita);
    cs.view='pedir';cs.flash='Listo, cargamos ese pedido. Cámbialo si quieres y confirma.';renderClient();scrollTop();});
  el.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>{
    const id=b.dataset.cancel;
    if(cs.armed!==id){cs.armed=id;renderClient();return;}
    state.orders=state.orders.filter(o=>o.id!==id);cs.armed=null;cs.flash='Pedido cancelado.';save();renderClient();renderAdmin();});
}

function nextAuto(c){
  const sod=startOfDay(Date.now());
  for(let i=1;i<=7;i++){const t=addDays(sod,i),a=c.auto&&c.auto[dowIdx(t)];if(a&&a.on&&itemsBags(a.items))return {t,items:a.items};}
  return null;
}
function renderAuto(el,c){
  if(!cs.autoDraft)cs.autoDraft=cloneAuto(c.auto);
  const a=cs.autoDraft,last=lastOrder(c.code),nx=nextAuto(c);
  const wkText=()=>{let b=0,m=0;for(let i=0;i<7;i++)if(a[i].on){b+=itemsBags(a[i].items);m+=itemsTotal(a[i].items);}return plural(b,'bolsa','bolsas')+' · '+money(m);};
  const rows=DOW_LONG.map((name,i)=>{const r=a[i];
    return '<div class="auto-row'+(r.on?' on':'')+'"><div class="auto-top"><div><div class="auto-day">'+cap(name)+'</div>'+
      '<div class="auto-sum" id="asum-'+i+'">'+(r.on?esc(bagsText(r.items))+' · '+money(itemsTotal(r.items)):'Sin pedido')+'</div></div>'+
      '<button class="tgl'+(r.on?' on':'')+'" data-i="'+i+'" role="switch" aria-checked="'+r.on+'" aria-label="Pedido automático del '+name+'"></button></div>'+
      (r.on?'<div class="auto-qty">'+SIZES.map(s=>'<div class="aq"><label for="aq-'+i+'-'+s+'">'+s+' kg</label><input type="number" min="0" inputmode="numeric" id="aq-'+i+'-'+s+'" data-i="'+i+'" data-sz="'+s+'" value="'+r.items[s]+'"></div>').join('')+'</div>':'')+'</div>';}).join('');
  el.innerHTML='<div class="cw">'+clientHeader(c)+
    '<p class="auto-intro">Prende los días que quieras y te mandamos el pedido solo, sin que tengas que pedirlo.</p>'+
    (nx?'<div class="next-auto"><div><span>Siguiente pedido automático</span><b>'+esc(dayLabel(localISO(nx.t)))+'</b></div><div class="mono">'+esc(bagsText(nx.items))+'</div></div>':'')+
    '<div>'+rows+(cs.autoMsg?'<div class="auto-msg" role="status">'+esc(cs.autoMsg)+'</div>':'')+'</div>'+
    '<div class="paybar"><div><div class="totlabel">Por semana</div><div class="totval sm" id="auto-week">'+wkText()+'</div></div><button class="btn primary" id="save-auto">Guardar</button></div></div>';
  bindHeader(el);
  const tpl=()=>{const on=autoDays(a).find(i=>itemsBags(a[i].items));return on!=null?qtys(a[on].items):last?need(last):qtys({5:5});};
  el.querySelectorAll('.tgl').forEach(t=>t.onclick=()=>{const i=+t.dataset.i;a[i].on=!a[i].on;if(a[i].on&&!itemsBags(a[i].items))a[i].items=tpl();cs.autoMsg='';renderClient();});
  el.querySelectorAll('.aq input').forEach(inp=>inp.oninput=()=>{
    const i=+inp.dataset.i;a[i].items[inp.dataset.sz]=Math.max(0,parseInt(inp.value,10)||0);
    document.getElementById('asum-'+i).textContent=bagsText(a[i].items)+' · '+money(itemsTotal(a[i].items));
    document.getElementById('auto-week').textContent=wkText();});
  document.getElementById('save-auto').onclick=()=>{
    c.auto=cloneAuto(a);save();const d=autoDays(c.auto);
    cs.autoMsg=d.length?'Guardado. Te mandamos tu pedido cada '+d.map(i=>DOW_LONG[i]).join(', ')+'.':'Listo, apagaste los pedidos automáticos.';
    renderClient();renderAdmin();};
}
