'use strict';
/* ===== Vista del empleado: producción o administrador ===== */
const ss={code:null,error:'',typed:''};
function staffLogout(){Object.assign(ss,{code:null,error:'',typed:''});renderAdmin();}

function renderStaff(el){
  const e=ss.code?state.employees.find(x=>x.code===ss.code):null;
  if(!e){staffLookup(el);return;}
  if(e.role==='Administrador'){drawAdmin(el,'Administrador',e);return;}
  renderProdStaff(el,e);
}

function staffLookup(el){
  const staff=state.employees.filter(e=>e.code);
  el.innerHTML='<div class="cw"><div class="brand"><div class="mark">H</div><div><h1>Central de Hielo</h1><span>Entrada del equipo</span></div></div>'+
    '<div class="card lookup"><label for="staff-code">Tu código de empleado</label>'+
    '<div class="row"><input id="staff-code" type="text" placeholder="Ej. PRO-ROSAJI-201" autocomplete="off" autocapitalize="characters" spellcheck="false" value="'+esc(ss.typed)+'"><button class="btn" id="staff-go">Entrar</button></div>'+
    (ss.error?'<div class="error" role="alert">'+esc(ss.error)+'</div>':'')+
    (CLOUD?'':'<div class="hint">Para probar: '+staff.map(e=>'<button class="code-chip" data-code="'+esc(e.code)+'">'+esc(e.code)+'</button> '+esc(e.role)).join(' · ')+'</div>')+'</div></div>';
  const inp=document.getElementById('staff-code');
  const go=async v=>{v=String(v||'').trim().toUpperCase();ss.typed=v;let e;
    if(CLOUD){const b=document.getElementById('staff-go');b.disabled=true;b.textContent='Buscando…';
      try{e=await staffEnter(v);}catch(err){ss.error='Sin conexión. Revisa tu internet.';renderAdmin();return;}
      if(e&&e.role!=='Producción'){ss.error='Los administradores entran en admin.'+DOMAIN+' con su correo.';renderAdmin();return;}}
    else e=state.employees.find(x=>x.code&&x.code.toUpperCase()===v);
    if(e){ss.code=e.code;ss.error='';ADM.tab='hoy';}else ss.error='Ese código no existe. Pídele el tuyo al dueño.';renderAdmin();};
  document.getElementById('staff-go').onclick=()=>go(inp.value);
  inp.onkeydown=ev=>{if(ev.key==='Enter')go(inp.value);};
  el.querySelectorAll('.code-chip').forEach(b=>b.onclick=()=>go(b.dataset.code));
}

/* producción: cuántas bolsas pidieron hoy y qué clientes faltan; sin precios */
function renderProdStaff(el,e){
  const os=(dayIndex()[todayISO()]||[]),wr=o=>o.window?WINDOWS.indexOf(o.window):-1,by=(a,b)=>wr(a)-wr(b)||a.ts-b.ts;
  const toPrep=os.filter(o=>!o.prepared&&o.status!=='entregado').sort(by),ready=os.filter(o=>o.prepared&&o.status!=='entregado').sort(by),done=os.filter(o=>o.status==='entregado');
  const all=statsOf(os).by,left=qtys();toPrep.forEach(o=>SIZES.forEach(s=>left[s]+=o.items[s].necesita));
  const total=itemsBags(all),row=(o,btn)=>'<div class="orow"><div class="who"><b>'+esc(o.name)+'</b><div class="items big">'+esc(bagsText(need(o)))+'</div>'+
    '<div class="meta2">'+(o.window?esc(o.window):'Lo antes posible')+(o.note?' · «'+esc(o.note)+'»':'')+'</div></div>'+btn+'</div>';
  el.innerHTML='<div class="sw"><div class="mini-brand">Central de Hielo</div>'+
    '<div class="greet"><div><h2>Hola, '+esc(e.name.split(' ')[0])+'</h2><div class="code">Producción · '+esc(e.code)+'</div></div><button class="link-out" id="staff-out">Cambiar código</button></div>'+
    '<div class="sub-title">Hoy pidieron '+plural(total,'bolsa','bolsas')+' ('+SIZES.reduce((a,s)=>a+s*all[s],0)+' kg)</div>'+
    '<div class="ptiles">'+SIZES.map(s=>'<div class="'+(left[s]?'':'zero')+'"><span>'+s+' kg</span><b>'+all[s]+'</b><small>'+(left[s]?'Faltan '+left[s]+' por preparar':'Todo listo')+'</small></div>').join('')+'</div>'+
    '<div class="section"><div class="sec-h"><h2>Por preparar</h2><span>'+plural(toPrep.length,'cliente','clientes')+'</span></div>'+
      (toPrep.length?toPrep.map(o=>row(o,'<button class="btn sm" data-prep="'+esc(o.id)+'">Ya está lista</button>')).join(''):'<div class="empty">No falta nada por preparar.</div>')+'</div>'+
    '<div class="section"><div class="sec-h"><h2>Listas, falta entregar</h2><span>'+plural(ready.length,'cliente','clientes')+'</span></div>'+
      (ready.length?ready.map(o=>row(o,'<button class="undo" data-unprep="'+esc(o.id)+'">Deshacer</button><button class="btn sm ghost" data-give="'+esc(o.id)+'">Entregada</button>')).join(''):'<div class="empty">Nada esperando entrega.</div>')+
      (done.length?'<details class="done-list"><summary>Ya entregadas ('+done.length+')</summary>'+done.map(o=>row(o,'<span class="ok">'+svgIcon('check')+'Entregada</span>')).join('')+'</details>':'')+'</div></div>';
  document.getElementById('staff-out').onclick=staffLogout;
  const set=(id,f)=>{const o=state.orders.find(x=>x.id===id);if(o){f(o);save();renderAdmin();}};
  el.querySelectorAll('[data-prep]').forEach(b=>b.onclick=()=>set(b.dataset.prep,o=>o.prepared=true));
  el.querySelectorAll('[data-unprep]').forEach(b=>b.onclick=()=>set(b.dataset.unprep,o=>o.prepared=false));
  el.querySelectorAll('[data-give]').forEach(b=>b.onclick=()=>set(b.dataset.give,o=>o.status='entregado'));
}
