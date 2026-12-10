'use strict';
/* ===== Panel: calendario y clientes ===== */
PANELS.calendario=function(el){
  const y=ADM.calY,mo=ADM.calM,first=new Date(y,mo,1).getTime(),last=new Date(y,mo+1,0).getTime();
  const gs=addDays(first,-dowIdx(first)),ge=addDays(last,6-dowIdx(last)),idx=dayIndex(),t=todayISO(),own=OWNER();
  if(!ADM.calSel)ADM.calSel=t;
  const val=os=>{const d=statsOf(os.filter(o=>o.status==='entregado'));return {v:own?d.profit:d.rev,n:d.n};};
  const info=[];
  for(let d=gs;d<=ge;d=addDays(d,1)){const iso=localISO(d),os=idx[iso]||[],x=val(os);
    info.push({d,iso,v:x.v,done:x.n,pend:os.filter(o=>o.status!=='entregado').length+(iso>t?autoFor(d).length:0),inM:new Date(d).getMonth()===mo});}
  /* semana en foco: la del día elegido; si no está en este mes, la de hoy o la primera */
  const ws=x=>localISO(weekStart(parseISO(x)));
  let focus=ws(ADM.calSel);
  if(!info.some(x=>ws(x.iso)===focus))focus=info.some(x=>x.iso===t)?ws(t):info[0].iso;
  const fIdx=info.findIndex(x=>x.iso===focus)/7;
  const inM=info.filter(x=>x.inM&&x.iso<=t),mV=inM.reduce((a,x)=>a+x.v,0),mN=inM.reduce((a,x)=>a+x.done,0);
  let grid='<div class="cal">'+DOW.map(d=>'<div class="cal-dow">'+d+'</div>').join('')+'<div class="cal-dow wk">Semana</div>';
  for(let w=0;w<info.length;w+=7){
    const dist=Math.min(3,Math.abs(w/7-fIdx)),tier='t'+dist,days=info.slice(w,w+7);
    const wV=days.reduce((a,x)=>a+x.v,0),wD=days.reduce((a,x)=>a+x.done,0),wP=days.reduce((a,x)=>a+x.pend,0);
    grid+='<div class="cal-row '+tier+'">'+days.map(x=>{
      let body='';
      if(dist===0)body=(x.done?'<span class="cd-gain">'+money(x.v)+'</span><span class="cd-sub">'+plural(x.done,'entrega','entregas')+'</span>':'')+
        (x.pend?'<span class="cd-sub"'+(x.done?'':' style="margin-top:auto"')+'>'+x.pend+' por entregar</span>':'');
      else if(dist===1)body=x.done?'<span class="cd-gain">'+money(x.v)+'</span>':x.pend?'<span class="cd-sub" style="margin-top:auto">'+x.pend+' pend.</span>':'';
      else body=x.done?'<span class="cd-mini">'+moneyShort(x.v)+'</span>':x.pend?'<span class="cd-mini soft">'+x.pend+' pend.</span>':'';
      return '<button class="cal-cell '+tier+(x.inM?'':' out')+(x.iso===t?' today':'')+(ADM.calSel===x.iso?' sel':'')+'" data-day="'+x.iso+'" aria-label="'+esc(dayLabel(x.iso))+'"><span class="cd-num">'+new Date(x.d).getDate()+'</span>'+body+'</button>';
    }).join('')+'<div class="cal-week '+tier+'">'+(dist===0?'<span>Esta semana</span>':'')+'<b>'+(wV?(dist>1?moneyShort(wV):money(wV)):'—')+'</b>'+
      (dist===0?'<span>'+plural(wD,'entrega','entregas')+(wP?', '+wP+' por entregar':'')+'</span>':'')+'</div></div>';
  }
  grid+='</div>';
  const sIso=ADM.calSel,sOs=(idx[sIso]||[]).slice().sort((a,b)=>a.ts-b.ts),sAu=sIso>t?autoFor(parseISO(sIso)):[],sv=val(sOs);
  const detail='<div class="section"><div class="sec-h"><h2>'+esc(dayLabel(sIso))+'</h2><span>'+plural(sOs.length+sAu.length,'pedido','pedidos')+(sv.n?', '+(own?'ganancia ':'ventas ')+money(sv.v):'')+'</span></div>'+
    sOs.map(o=>orow(o,sIso<=t?actFor(o):'')).join('')+
    sAu.map(x=>'<div class="orow"><div class="who"><b>'+esc(x.c.name)+'</b><div class="items">'+esc(bagsText(x.items))+'</div><div class="meta2"><span class="badge">Auto</span>Se crea solo a las 6:00</div></div><div class="amt">'+money(itemsTotal(x.items))+'</div></div>').join('')+
    (!sOs.length&&!sAu.length?'<div class="empty">Sin pedidos este día.</div>':'')+'</div>';
  el.innerHTML='<div class="cal-head"><div><h2 class="cal-title">'+esc(cap(new Date(first).toLocaleDateString('es-MX',{month:'long',year:'numeric'})))+'</h2>'+
    '<div class="cal-sum">'+(own?'Ganancia':'Ventas')+' del mes <b>'+money(mV)+'</b> en '+plural(mN,'entrega','entregas')+'</div></div>'+
    '<div class="cal-nav"><button id="cal-today">Hoy</button><button id="cal-prev" aria-label="Mes anterior">‹</button><button id="cal-next" aria-label="Mes siguiente">›</button></div></div>'+
    grid+'<p class="cal-note">La semana del día que tocas se ve grande; las demás se hacen chicas. '+(own?'Cada día muestra la ganancia (venta menos costo) de lo entregado.':'Cada día muestra las ventas de lo entregado.')+'</p>'+detail;
  el.querySelectorAll('.cal-cell').forEach(b=>b.onclick=()=>{ADM.calSel=b.dataset.day;renderAdmin();});
  const mv=n=>{ADM.calM+=n;if(ADM.calM<0){ADM.calM=11;ADM.calY--;}if(ADM.calM>11){ADM.calM=0;ADM.calY++;}
    const f=new Date(ADM.calY,ADM.calM,1);ADM.calSel=(f.getFullYear()===new Date().getFullYear()&&f.getMonth()===new Date().getMonth())?todayISO():localISO(f.getTime());renderAdmin();};
  document.getElementById('cal-prev').onclick=()=>mv(-1);
  document.getElementById('cal-next').onclick=()=>mv(1);
  document.getElementById('cal-today').onclick=()=>{const n=new Date();ADM.calY=n.getFullYear();ADM.calM=n.getMonth();ADM.calSel=todayISO();renderAdmin();};
  bindOrderActions(el);
};

function makeCode(name){
  const b=name.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z]/g,'').slice(0,3).toUpperCase()||'CLI';
  let code;do{code=b+'-'+(100+Math.floor(Math.random()*900));}while(findClient(code));return code;
}
PANELS.clientes=function(el){
  const msg=ADM.msg.client||'';delete ADM.msg.client;
  const tabs=ZONES.map(z=>{const inZ=state.clients.filter(c=>c.zone===z),al=inZ.some(c=>c.hasSensor&&c.sensorPct<=ALERT_THRESHOLD);
    return '<button data-z="'+esc(z)+'" class="'+(ADM.zone===z?'active':'')+'">'+esc(z)+'<span class="zn-count">'+inZ.length+'</span>'+(al?'<span class="zn-dot" title="Congelador bajo"></span>':'')+'</button>';}).join('');
  const form=ADM.newClient?'<div class="new-client"><div class="form-grid">'+
      '<label class="field wide" for="nc-name"><span>Nombre o negocio</span><input id="nc-name" type="text" placeholder="Ej. Pastelería El Roble"></label>'+
      '<label class="field" for="nc-zone"><span>Zona</span><select id="nc-zone">'+ZONES.map(z=>'<option'+(z===ADM.zone?' selected':'')+'>'+esc(z)+'</option>').join('')+'</select></label>'+
      '<label class="field" for="nc-phone"><span>Teléfono</span><input id="nc-phone" type="tel" placeholder="33 0000 0000"></label>'+
      '<label class="field wide" for="nc-loc"><span>Dirección</span><input id="nc-loc" type="text" placeholder="Calle, número y colonia"></label></div>'+
      '<div class="row-btns"><button class="btn" id="nc-save">Crear cliente</button><button class="btn ghost" id="nc-cancel">Cancelar</button></div><div class="save-msg" id="nc-msg"></div></div>':'';
  const cards=state.clients.filter(c=>c.zone===ADM.zone).map(c=>{
    const w=clientWeekly(c),stock=clientStock(c),ad=autoDays(c.auto);
    let gauge='';
    if(c.hasSensor){const low=c.sensorPct<=ALERT_THRESHOLD;
      gauge='<div class="gauge'+(low?' low':'')+'">'+ringSvg(c.sensorPct/100,56,7,low?'low':'')+'<div><div class="g-pct'+(low?' low':'')+'">'+c.sensorPct+'%</div>'+
        '<div class="g-est">Congelador: ≈ '+Math.round(c.sensorPct/100*FRIDGE_CAPACITY)+' de '+FRIDGE_CAPACITY+' bolsas de 5 kg'+(low?'. Reabastecer':'')+'</div></div></div>';}
    return '<div class="pcard"><div class="p-head"><div><div class="p-name">'+esc(c.name)+'</div><div class="p-loc">'+esc(c.location||'Sin dirección')+(c.phone?' · Tel. '+esc(c.phone):'')+'</div></div><div class="p-code">'+esc(c.code)+'</div></div>'+
      gauge+
      '<div class="two"><div><span>Bolsas por semana</span><b>'+w.bags.toFixed(0)+'</b></div><div><span>Ingreso por semana</span><b>'+money(w.income)+'</b></div></div>'+
      '<div><span class="stock-t">Le quedan'+(stock.when?' (dijo '+esc(dayLabel(localISO(stock.when)).toLowerCase())+')':'')+'</span><div class="stock-row">'+
        SIZES.map(s=>'<div class="stock-chip"><div class="sc-n">'+stock.q[s]+'</div><div class="sc-l">'+s+' kg</div></div>').join('')+'</div></div>'+
      '<div class="p-foot">'+(ad.length?'<span class="auto-on">Automático: '+ad.map(d=>DOW[d]).join(', ')+'</span>':'<span>Sin pedido automático</span>')+
        '<button class="link-btn" data-copy="'+esc(c.code)+'">Copiar enlace</button></div></div>';
  }).join('');
  el.innerHTML='<div class="zone-bar"><div class="zone-tabs" role="tablist" aria-label="Zonas">'+tabs+'</div>'+
    (ADM.newClient?'':'<button class="btn sm" id="nc-open">'+svgIcon('plus')+'Nuevo cliente</button>')+'</div>'+
    (msg?'<div class="flash" role="status">'+esc(msg)+'</div>':'')+form+
    (cards?'<div class="profile-grid">'+cards+'</div>':'<div class="empty">Sin clientes en esta zona.</div>')+
    '<p class="cal-note" style="margin-top:16px">El nivel del congelador es simulado. Con un sensor real de peso o altura se actualiza solo y avisa al bajar de '+ALERT_THRESHOLD+'%.</p>';
  el.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{ADM.zone=b.dataset.z;renderAdmin();});
  const op=document.getElementById('nc-open');if(op)op.onclick=()=>{ADM.newClient=true;renderAdmin();document.getElementById('nc-name').focus();};
  const cc=document.getElementById('nc-cancel');if(cc)cc.onclick=()=>{ADM.newClient=false;renderAdmin();};
  const sv=document.getElementById('nc-save');
  if(sv)sv.onclick=()=>{
    const name=document.getElementById('nc-name').value.trim();
    if(!name){document.getElementById('nc-msg').textContent='Escribe el nombre del cliente.';return;}
    const code=makeCode(name),zone=document.getElementById('nc-zone').value;
    state.clients.push({code,name,zone,phone:document.getElementById('nc-phone').value.trim(),location:document.getElementById('nc-loc').value.trim(),hasSensor:false});
    save();Object.assign(ADM,{newClient:false,zone});ADM.msg.client='Listo: '+name+' tiene el código '+code+'. Copia su enlace para hacer su QR.';renderAdmin();renderClient();};
  const base=location.href.split('#')[0].split('?')[0];
  el.querySelectorAll('[data-copy]').forEach(b=>b.onclick=()=>{
    const url=base+'?code='+encodeURIComponent(b.dataset.copy);
    const done=()=>{b.textContent='Copiado';setTimeout(()=>{b.textContent='Copiar enlace';},1400);};
    try{navigator.clipboard.writeText(url).then(done,()=>{b.textContent=url;});}catch(e){b.textContent=url;}});
};
