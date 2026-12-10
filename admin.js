'use strict';
/* ===== Panel del dueño: estructura y pantalla "Hoy" ===== */
const ADM={tab:'hoy',calY:new Date().getFullYear(),calM:new Date().getMonth(),calSel:null,zone:'Centro',range:'semana',newClient:false,msg:{}};
const TABS=[['hoy','Hoy','list'],['calendario','Calendario','cal'],['clientes','Clientes','pin'],['produccion','Producción','box'],['administrar','Administrar','tag']];
function OWNER(){return ROLE==='Dueño';}
let CUR_WHO='';
const PANELS={};

function ringSvg(pct,size,sw,cls){
  const h=size/2,r=(size-sw)/2,c=2*Math.PI*r,p=Math.max(0,Math.min(1,pct));
  return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 '+size+' '+size+'" aria-hidden="true"><circle class="r-trk" cx="'+h+'" cy="'+h+'" r="'+r+'" stroke-width="'+sw+'"/>'+
    (p>0?'<circle class="r-val '+(cls||'')+'" cx="'+h+'" cy="'+h+'" r="'+r+'" stroke-width="'+sw+'" stroke-dasharray="'+c.toFixed(2)+'" stroke-dashoffset="'+(c*(1-p)).toFixed(2)+'" transform="rotate(-90 '+h+' '+h+')"/>':'')+'</svg>';
}
function go(tab,extra){Object.assign(ADM,{tab},extra||{});renderAdmin();scrollTop();}
function setDelivered(id,val){const o=state.orders.find(x=>x.id===id);if(!o)return;o.status=val?'entregado':'pendiente';save();renderAdmin();}
function shortName(n){return n.split(' · ')[0];}
function lowFreezers(){return state.clients.filter(c=>c.hasSensor&&c.sensorPct<=ALERT_THRESHOLD).sort((a,b)=>a.sensorPct-b.sensorPct);}

/* una fila de pedido; act = botón de la derecha */
function orow(o,act){
  const meta=(o.window||(isFuture(o)?deliveryText(o):'Lo antes posible'))+(o.note?' · «'+o.note+'»':'');
  return '<div class="orow"><div class="who"><b>'+esc(o.name)+'</b><div class="items">'+esc(bagsText(need(o)))+'</div>'+
    '<div class="meta2">'+(o.source==='auto'?'<span class="badge">Auto</span>':'')+(o.prepared&&o.status!=='entregado'?'<span class="badge">Preparado</span>':'')+esc(meta)+'</div></div><div class="amt">'+money(o.total)+'</div>'+(act||'')+'</div>';
}
function actFor(o){
  return o.status==='entregado'
    ?'<span class="ok">'+svgIcon('check')+'Entregado</span><button class="undo" data-undo="'+esc(o.id)+'">Deshacer</button>'
    :'<button class="btn sm" data-deliver="'+esc(o.id)+'">Entregar</button>';
}
function bindOrderActions(el){
  el.querySelectorAll('[data-deliver]').forEach(b=>b.onclick=()=>setDelivered(b.dataset.deliver,true));
  el.querySelectorAll('[data-undo]').forEach(b=>b.onclick=()=>setDelivered(b.dataset.undo,false));
}

function renderAdmin(){
  const ad=document.getElementById('admin-view'),sf=document.getElementById('staff-view');if(!ad||!state||MODE==='cliente')return;
  if(VIEW==='staff'){ad.innerHTML='';renderStaff(sf);}
  else if(CLOUD&&!CL.role){sf.innerHTML='';renderLogin(ad);}
  else if(CLOUD){sf.innerHTML='';drawAdmin(ad,CL.role,CL.role==='Dueño'?state.employees.find(e=>e.role==='Dueño'):{name:''});}
  else{sf.innerHTML='';drawAdmin(ad,'Dueño',state.employees.find(e=>e.role==='Dueño'));}
}
function drawAdmin(el,role,who){
  ROLE=role;CUR_WHO=who?who.name:'';
  const tabs=TABS.filter(t=>OWNER()||t[0]!=='administrar');
  if(!tabs.some(t=>t[0]===ADM.tab))ADM.tab='hoy';
  const st=statsOf(dayIndex()[todayISO()]||[]),low=lowFreezers().length;
  const h=new Date().getHours(),hi=h<12?'Buenos días':h<19?'Buenas tardes':'Buenas noches';
  const first=who?who.name.split(' ')[0]:'';
  el.innerHTML='<div class="adm"><header class="a-top"><div><div class="date">'+esc(cap(new Date().toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'})))+(OWNER()?'':' · Administrador')+'</div>'+
    '<h1>'+hi+(first?', '+esc(first):'')+'</h1></div>'+(CLOUD&&MODE==='admin'?'<button class="link-out" id="cloud-out">Salir</button>':OWNER()?'':'<button class="link-out" id="staff-out">Cambiar código</button>')+'</header>'+
    '<nav class="tabs" aria-label="Secciones">'+tabs.map(t=>'<button data-tab="'+t[0]+'" class="'+(ADM.tab===t[0]?'active':'')+'"'+(ADM.tab===t[0]?' aria-current="page"':'')+'>'+svgIcon(t[2])+'<span class="tl">'+t[1]+'</span>'+
      (t[0]==='hoy'&&st.pend?'<em class="nb">'+st.pend+'</em>':'')+(t[0]==='clientes'&&low?'<em class="nb alert">'+low+'</em>':'')+'</button>').join('')+'</nav>'+
    '<section id="adm-panel"></section></div>';
  el.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>go(b.dataset.tab));
  const so=document.getElementById('staff-out');if(so)so.onclick=staffLogout;
  const co=document.getElementById('cloud-out');if(co)co.onclick=cloudSignOut;
  (PANELS[ADM.tab]||PANELS.hoy)(document.getElementById('adm-panel'));
}

PANELS.hoy=function(el){
  const idx=dayIndex(),os=idx[todayISO()]||[],st=statsOf(os),low=lowFreezers();
  const wr=o=>o.window?WINDOWS.indexOf(o.window):-1;
  const pend=os.filter(o=>o.status!=='entregado').sort((a,b)=>wr(a)-wr(b)||a.ts-b.ts);
  const done=os.filter(o=>o.status==='entregado').sort((a,b)=>b.ts-a.ts);
  const pct=st.n?Math.round(st.done/st.n*100):0;
  const tm=addDays(startOfDay(Date.now()),1),tmO=(idx[localISO(tm)]||[]).filter(o=>o.status!=='entregado'),tmA=autoFor(tm),tot=qtys();
  tmO.forEach(o=>SIZES.forEach(s=>tot[s]+=o.items[s].necesita));tmA.forEach(x=>SIZES.forEach(s=>tot[s]+=x.items[s]||0));
  const tmRows=tmO.map(o=>orow(o,'')).join('')+tmA.map(x=>'<div class="orow"><div class="who"><b>'+esc(x.c.name)+'</b><div class="items">'+esc(bagsText(x.items))+'</div><div class="meta2"><span class="badge">Auto</span>Se crea solo a las 6:00</div></div><div class="amt">'+money(itemsTotal(x.items))+'</div></div>').join('');
  el.innerHTML=
    '<div class="sum"><div><span>Entregados</span><b>'+st.done+' de '+st.n+'</b><div class="prog"><i style="width:'+pct+'%"></i></div></div>'+
      '<div><span>Bolsas por preparar</span><b>'+st.pendBags+'</b><small>'+esc(st.pendBags?bagsText(st.pendBy):'Nada pendiente')+'</small></div>'+
      '<div><span>Ventas de hoy</span><b>'+money(st.rev)+'</b><small>'+(OWNER()?'Ganancia '+money(st.profit):'De '+plural(st.n,'pedido','pedidos'))+'</small></div></div>'+
    (low.length?'<button class="alert-bar" id="go-low"><span>'+(low.length===1?'1 congelador bajo':low.length+' congeladores bajos')+': '+esc(low.map(c=>shortName(c.name)+' '+c.sensorPct+'%').join(', '))+'</span>Ver</button>':'')+
    '<div class="section"><div class="sec-h"><h2>Por entregar</h2><span>'+plural(pend.length,'pedido','pedidos')+'</span></div>'+
      (pend.length?pend.map(o=>orow(o,actFor(o))).join(''):'<div class="empty">Todo entregado por hoy.</div>')+
      (done.length?'<details class="done-list"><summary>Ya entregados ('+done.length+')</summary>'+done.map(o=>orow(o,actFor(o))).join('')+'</details>':'')+'</div>'+
    '<div class="section"><div class="sec-h"><h2>Mañana</h2><span>'+esc(cap(new Date(tm).toLocaleDateString('es-MX',{weekday:'long',day:'numeric'})))+'</span></div>'+
      (tmRows?tmRows+'<div class="tot-line">'+SIZES.filter(s=>tot[s]).map(s=>'<span class="szc">'+tot[s]+' × '+s+' kg</span>').join('')+'</div>':'<div class="empty">Nada programado todavía.</div>')+'</div>';
  bindOrderActions(el);
  const gl=document.getElementById('go-low');if(gl)gl.onclick=()=>go('clientes',{zone:low[0].zone});
};
